import type { Prisma } from "@prisma/client";
import { notDeleted } from "@/server/services/user.service";
import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import { sendAccountStatusEmail } from "@/server/mail/account";
import { adminUserHref, findUserIds } from "@/server/services/admin-dashboard.service";
import { adminService } from "@/server/services/admin.service";
import type { AdminActionKey } from "@/lib/admin-actions";
import { adminLogService } from "@/server/services/admin-log.service";
import { notificationService } from "@/server/services/notification.service";
import type { AdminChatsQuery, ChatMessagesQuery, ReportsQuery, ResolveReportInput } from "@/server/validations/admin.schema";

const PAGE_SIZE = 20;
/** Messages shown next to a report. */
const CONTEXT_MESSAGES = 20;
const TRANSCRIPT_PAGE = 50;
const DAY = 24 * 60 * 60 * 1000;

const reportNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "REPORT_NOT_FOUND", "This report could not be found");
const chatNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "CHAT_NOT_FOUND", "This chat could not be found");
const reportClosed = () => new ServiceError(HTTP_STATUS.CONFLICT, "REPORT_CLOSED", "This report has already been handled");

const since = (within: ReportsQuery["within"]) =>
  within === "ANY" ? {} : { createdAt: { gte: new Date(Date.now() - Number(within) * DAY) } };

/** Reports filed by or against someone matching the search. */
async function byPerson(q: string | undefined): Promise<Prisma.ReportWhereInput> {
  if (!q) return {};
  const ids = await findUserIds(q);
  return { OR: [{ reportedUserId: { in: ids } }, { reporterId: { in: ids } }] };
}

// People and plans are looked up by id, not included: a required relation whose row is gone makes Prisma throw.
async function loadPeople(ids: string[]) {
  const rows = await prisma.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      avatar: true,
      role: true,
      verificationStatus: true,
      suspendedAt: true,
      deletedAt: true,
    },
  });
  const byId = new Map(
    rows.map(({ firstName, lastName, avatar, ...row }) => [
      row.id,
      { ...row, name: `${firstName} ${lastName}`.trim(), avatarUrl: avatar?.url ?? null, href: adminUserHref(row) },
    ])
  );
  return (id: string) =>
    byId.get(id) ?? {
      id,
      name: "Deleted user",
      email: "—",
      avatarUrl: null,
      href: null,
      role: "USER" as const,
      verificationStatus: "NONE" as const,
      suspendedAt: null,
      deletedAt: new Date(0),
    };
}

async function loadPlanTitles(ids: string[]) {
  const rows = ids.length
    ? await prisma.plan.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, title: true } })
    : [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  return (id: string) => byId.get(id) ?? null;
}

const messageSelect = { id: true, senderId: true, kind: true, text: true, sharedPlanId: true, createdAt: true } as const;

/** One page of a chat, oldest first, ending just before `before` (or at the latest message). */
async function loadMessages(matchId: string, take: number, before?: Date) {
  const rows = await prisma.message.findMany({
    where: { matchId, ...(before && { createdAt: { lt: before } }) },
    select: messageSelect,
    orderBy: { createdAt: "desc" },
    take: take + 1,
  });
  const page = rows.slice(0, take).reverse();
  const planOf = await loadPlanTitles(page.flatMap((message) => message.sharedPlanId ?? []));
  return {
    hasOlder: rows.length > take,
    messages: page.map(({ sharedPlanId, ...message }) => ({ ...message, sharedPlan: sharedPlanId ? planOf(sharedPlanId) : null })),
  };
}

/** User reports, what the admin decides about them, and the chats they are about. */
export const adminReportsService = {
  /** What waits for the admin: KYC selfies to review and open reports (sidebar badges and the bell). */
  async pendingCounts() {
    const [kyc, reports] = await Promise.all([
      prisma.user.count({ where: { AND: [notDeleted, { role: "USER", verificationStatus: "PENDING" }] } }),
      prisma.report.count({ where: { status: "OPEN" } }),
    ]);
    return { kyc, reports };
  },

  openCount() {
    return prisma.report.count({ where: { status: "OPEN" } });
  },

  async list({ status, q, reason, within, page }: ReportsQuery) {
    const byStatus: Record<ReportsQuery["status"], Prisma.ReportWhereInput> = {
      OPEN: { status: "OPEN" },
      WARNED: { status: "WARNED" },
      ACTIONED: { status: "ACTIONED" },
      REVIEWED: { status: "REVIEWED" },
      DISMISSED: { status: "DISMISSED" },
      ALL: {},
    };
    const base: Prisma.ReportWhereInput = { AND: [await byPerson(q), since(within), reason === "ALL" ? {} : { reason }] };
    const where: Prisma.ReportWhereInput = { AND: [base, byStatus[status]] };

    const [rows, total, groups] = await Promise.all([
      prisma.report.findMany({
        where,
        select: { id: true, reason: true, details: true, status: true, createdAt: true, reporterId: true, reportedUserId: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.report.count({ where }),
      prisma.report.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
    ]);
    const [personOf, against] = await Promise.all([
      loadPeople(rows.flatMap((row) => [row.reporterId, row.reportedUserId])),
      prisma.report.groupBy({
        by: ["reportedUserId"],
        where: { reportedUserId: { in: rows.map((row) => row.reportedUserId) } },
        _count: { _all: true },
      }),
    ]);
    const count = (key: string) => groups.find((group) => group.status === key)?._count._all ?? 0;

    return {
      reports: rows.map(({ reporterId, reportedUserId, ...row }) => ({
        ...row,
        reporter: personOf(reporterId),
        reportedUser: personOf(reportedUserId),
        reportsAgainstUser: against.find((group) => group.reportedUserId === reportedUserId)?._count._all ?? 1,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
      counts: {
        OPEN: count("OPEN"),
        WARNED: count("WARNED"),
        ACTIONED: count("ACTIONED"),
        REVIEWED: count("REVIEWED"),
        DISMISSED: count("DISMISSED"),
        ALL: groups.reduce((sum, group) => sum + group._count._all, 0),
      },
    };
  },

  /** One report with the end of the chat it came from and what else was reported about this person. */
  async detail(reportId: string) {
    if (!isObjectId(reportId)) throw reportNotFound();
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        reason: true,
        details: true,
        status: true,
        createdAt: true,
        reviewedAt: true,
        resolutionNote: true,
        reporterId: true,
        reportedUserId: true,
        matchId: true,
      },
    });
    if (!report) throw reportNotFound();
    const { reporterId, reportedUserId, matchId, ...rest } = report;
    const aboutUser: Prisma.ReportWhereInput = { reportedUserId, id: { not: reportId } };

    const [personOf, filedByReporter, otherCount, others, match] = await Promise.all([
      loadPeople([reporterId, reportedUserId]),
      prisma.report.count({ where: { reporterId } }),
      prisma.report.count({ where: aboutUser }),
      prisma.report.findMany({
        where: aboutUser,
        select: { id: true, reason: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      matchId ? prisma.match.findUnique({ where: { id: matchId }, select: { id: true, planId: true } }) : null,
    ]);
    const [chat, planOf] = match
      ? await Promise.all([loadMessages(match.id, CONTEXT_MESSAGES), loadPlanTitles([match.planId])])
      : [null, null];

    return {
      ...rest,
      reporter: { ...personOf(reporterId), reportsFiled: filedByReporter },
      reportedUser: personOf(reportedUserId),
      otherReports: { total: otherCount, items: others },
      chat: match && chat ? { matchId: match.id, plan: planOf!(match.planId), ...chat } : null,
    };
  },

  /**
   * Closes a report. WARN tells the reported user why; SUSPEND deactivates the account. The note is what
   * that user reads; for DISMISS and REVIEWED it stays internal. The reporter is never named.
   */
  async resolve(reportId: string, adminId: string, input: ResolveReportInput) {
    if (!isObjectId(reportId)) throw reportNotFound();
    const report = await prisma.report.findUnique({ where: { id: reportId }, select: { status: true, reportedUserId: true } });
    if (!report) throw reportNotFound();
    if (report.status !== "OPEN") throw reportClosed();

    const { reportedUserId } = report;
    const note = input.note || null;
    const logDecision = async (action: AdminActionKey) => {
      const personOf = await loadPeople([reportedUserId]);
      const href = `/admin/reports/${reportId}`;
      await adminLogService.record({ adminId, action, target: personOf(reportedUserId).name, targetId: reportedUserId, href, note });
    };
    const review = { reviewedById: adminId, reviewedAt: new Date(), resolutionNote: note };

    if (input.action === "SUSPEND") {
      // Already suspended (e.g. from another report): just close the reports, keep the first reason.
      const target = await prisma.user.findUnique({ where: { id: reportedUserId }, select: { suspendedAt: true } });
      if (!target?.suspendedAt) await adminService.suspendUser(reportedUserId, adminId, note ?? "Reported by other members");
      // One decision closes every open report about this person.
      await prisma.report.updateMany({ where: { reportedUserId, status: "OPEN" }, data: { ...review, status: "ACTIONED" } });
      await logDecision("REPORT_SUSPENDED");
      return;
    }

    const target =
      input.action === "WARN"
        ? await prisma.user.findUnique({
            where: { id: reportedUserId },
            select: { email: true, firstName: true, role: true, suspendedAt: true, deletedAt: true },
          })
        : null;
    if (input.action === "WARN" && (!target || target.role === "ADMIN" || target.suspendedAt || target.deletedAt)) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "USER_UNAVAILABLE", "This account can't be warned: it is no longer active");
    }

    const status = { WARN: "WARNED", REVIEWED: "REVIEWED", DISMISS: "DISMISSED" } as const;
    // Only while still open, so a double click can't send two warnings.
    const { count } = await prisma.report.updateMany({
      where: { id: reportId, status: "OPEN" },
      data: { ...review, status: status[input.action] },
    });
    if (count === 0) throw reportClosed();
    await logDecision(({ WARN: "REPORT_WARNED", REVIEWED: "REPORT_REVIEWED", DISMISS: "REPORT_DISMISSED" } as const)[input.action]);

    if (target) {
      await notificationService.createSafely({
        userId: reportedUserId,
        type: "ACCOUNT_WARNING",
        title: "A warning from the WhyNot? team",
        body: `${note} Please follow our rules: another violation can get your account deactivated.`,
        link: "/legal/terms",
      });
      await sendAccountStatusEmail({ to: target.email, firstName: target.firstName, event: "WARNED", reason: note }).catch((error) =>
        console.error("Warning email failed", error)
      );
    }
  },

  /**
   * Chats an admin may open: only those attached to a report, latest report first.
   * All other conversations stay private.
   */
  async listChats({ q, status, page }: AdminChatsQuery) {
    const base: Prisma.ReportWhereInput = { AND: [{ matchId: { isSet: true } }, { matchId: { not: null } }, await byPerson(q)] };
    // Grouped per chat; grows only with the number of reported chats, not with all chats.
    const [all, open] = await Promise.all([
      prisma.report.groupBy({
        by: ["matchId"],
        where: base,
        _count: { _all: true },
        _max: { createdAt: true },
        orderBy: { _max: { createdAt: "desc" } },
      }),
      prisma.report.groupBy({ by: ["matchId"], where: { AND: [base, { status: "OPEN" }] }, _count: { _all: true } }),
    ]);
    const openOf = new Map(open.map((group) => [group.matchId, group._count._all]));
    const groups = status === "OPEN" ? all.filter((group) => openOf.has(group.matchId)) : all;
    const pageGroups = groups.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const ids = pageGroups.flatMap((group) => group.matchId ?? []);

    const [matches, messageCounts] = await Promise.all([
      prisma.match.findMany({
        where: { id: { in: ids } },
        select: { id: true, planId: true, organizerId: true, participantId: true, lastMessageAt: true },
      }),
      prisma.message.groupBy({ by: ["matchId"], where: { matchId: { in: ids } }, _count: { _all: true } }),
    ]);
    const [personOf, planOf] = await Promise.all([
      loadPeople(matches.flatMap((match) => [match.organizerId, match.participantId])),
      loadPlanTitles(matches.map((match) => match.planId)),
    ]);
    const matchOf = new Map(matches.map((match) => [match.id, match]));

    return {
      chats: pageGroups.flatMap((group) => {
        const match = matchOf.get(group.matchId ?? "");
        if (!match) return [];
        return {
          id: match.id,
          plan: planOf(match.planId),
          organizer: personOf(match.organizerId),
          participant: personOf(match.participantId),
          messages: messageCounts.find((row) => row.matchId === match.id)?._count._all ?? 0,
          lastMessageAt: match.lastMessageAt,
          reports: group._count._all,
          openReports: openOf.get(group.matchId) ?? 0,
          lastReportAt: group._max.createdAt,
        };
      }),
      total: groups.length,
      page,
      pageSize: PAGE_SIZE,
      counts: { ALL: all.length, OPEN: open.length },
    };
  },

  /** Read-only transcript of a reported chat, newest page first (`before` loads older ones). */
  async chat(matchId: string, { before }: ChatMessagesQuery, adminId: string) {
    if (!isObjectId(matchId)) throw chatNotFound();
    const [match, reports] = await Promise.all([
      prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true, planId: true, organizerId: true, participantId: true, createdAt: true },
      }),
      prisma.report.findMany({
        where: { matchId },
        select: { id: true, reason: true, status: true, createdAt: true, reportedUserId: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);
    if (!match || reports.length === 0) throw chatNotFound();

    const [personOf, planOf, chat] = await Promise.all([
      loadPeople([match.organizerId, match.participantId]),
      loadPlanTitles([match.planId]),
      loadMessages(matchId, TRANSCRIPT_PAGE, before),
    ]);
    if (!before) {
      await adminLogService.recordView({
        adminId,
        action: "CHAT_VIEWED",
        target: "Reported chat",
        targetId: match.id,
        href: `/admin/chats/${match.id}`,
      });
    }
    return {
      id: match.id,
      createdAt: match.createdAt,
      plan: planOf(match.planId),
      organizer: personOf(match.organizerId),
      participant: personOf(match.participantId),
      reports,
      ...chat,
    };
  },
};
