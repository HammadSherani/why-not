import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/server/services/user.service";

const DAY = 24 * 60 * 60 * 1000;

/** % change of `current` against `previous`; null when there is nothing to compare with. */
function trend(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Counts in the last `days` and in the `days` before that. */
async function periodCounts(count: (where: { createdAt: Prisma.DateTimeFilter }) => Promise<number>, days: number) {
  const now = Date.now();
  const start = new Date(now - days * DAY);
  const previousStart = new Date(now - 2 * days * DAY);
  const [current, previous] = await Promise.all([
    count({ createdAt: { gte: start } }),
    count({ createdAt: { gte: previousStart, lt: start } }),
  ]);
  return { current, previous, change: trend(current, previous) };
}

export type ActivityTone = "green" | "coral" | "blue" | "red" | "gray" | "purple";

export interface ActivityItem {
  id: string;
  type: "PLAN" | "USER" | "REQUEST" | "MATCH" | "REPORT";
  actor: { id: string; name: string; avatarUrl: string | null };
  action: string;
  detail: string;
  status: { label: string; tone: ActivityTone };
  at: Date;
  href: string;
}

const actorSelect = { id: true, firstName: true, lastName: true, avatar: true } as const;
type ActorRow = { id: string; firstName: string; lastName: string; avatar: { url: string } | null };
const actor = (user: ActorRow) => ({
  id: user.id,
  name: `${user.firstName} ${user.lastName}`.trim(),
  avatarUrl: user.avatar?.url ?? null,
});

// Relations are resolved by id rather than with Prisma includes: a required relation whose
// row was removed (e.g. a plan whose organizer was hard-deleted) makes the whole query throw.
const missingActor = (id: string) => ({ id, name: "Deleted user", avatarUrl: null });

async function loadActors(ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = unique.length ? await prisma.user.findMany({ where: { id: { in: unique } }, select: actorSelect }) : [];
  const byId = new Map(rows.map((row) => [row.id, actor(row)]));
  return (id: string) => byId.get(id) ?? missingActor(id);
}

async function loadPlanTitles(ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = unique.length ? await prisma.plan.findMany({ where: { id: { in: unique } }, select: { id: true, title: true } }) : [];
  const byId = new Map(rows.map((row) => [row.id, row.title]));
  return (id: string) => byId.get(id) ?? "Deleted plan";
}

function planStatus(status: string, startsAt: Date): ActivityItem["status"] {
  if (status === "ACTIVE") return startsAt > new Date() ? { label: "Live", tone: "green" } : { label: "Ended", tone: "gray" };
  if (status === "MATCHED") return { label: "Matched", tone: "coral" };
  if (status === "CANCELLED") return { label: "Cancelled", tone: "red" };
  return { label: "Completed", tone: "blue" };
}

const reasonLabel = (reason: string) => reason.charAt(0) + reason.slice(1).toLowerCase().replace(/_/g, " ");

export const adminDashboardService = {
  /** Stat cards; trends compare the last `days` with the `days` before. */
  async cards(days: number) {
    const now = new Date();
    const [totalUsers, livePlans, pendingRequests, verificationRequests, users, plans, requests] = await Promise.all([
      prisma.user.count({ where: notDeleted }),
      prisma.plan.count({ where: { status: "ACTIVE", startsAt: { gte: now } } }),
      prisma.planRequest.count({ where: { status: "PENDING", plan: { status: "ACTIVE", startsAt: { gte: now } } } }),
      prisma.user.count({ where: { AND: [notDeleted, { verificationStatus: "PENDING" }] } }),
      periodCounts((where) => prisma.user.count({ where: { AND: [notDeleted, where] } }), days),
      periodCounts((where) => prisma.plan.count({ where }), days),
      periodCounts((where) => prisma.planRequest.count({ where }), days),
    ]);
    return {
      totalUsers: { value: totalUsers, change: users.change, added: users.current },
      livePlans: { value: livePlans, change: plans.change, added: plans.current },
      pendingRequests: { value: pendingRequests, change: requests.change, added: requests.current },
      verificationRequests: { value: verificationRequests, change: null, added: null },
    };
  },

  /** Sign-ups per day for the last `days`, in the viewer's timezone (`tz` = getTimezoneOffset()). */
  async registrations(days: number, tz: number) {
    const offset = -tz * 60 * 1000;
    const todayLocal = Math.floor((Date.now() + offset) / DAY);
    const firstDay = todayLocal - days + 1;
    const since = new Date(firstDay * DAY - offset);

    const rows = await prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } });
    const counts = new Array<number>(days).fill(0);
    for (const { createdAt } of rows) {
      const index = Math.floor((createdAt.getTime() + offset) / DAY) - firstDay;
      if (index >= 0 && index < days) counts[index]++;
    }
    // Each point is the local calendar date (YYYY-MM-DD) and its count.
    return counts.map((count, index) => ({
      date: new Date((firstDay + index) * DAY).toISOString().slice(0, 10),
      count,
    }));
  },

  /** Live (upcoming), completed (matched or past) and cancelled plans. */
  async plansOverview() {
    const now = new Date();
    const [live, cancelled, total] = await Promise.all([
      prisma.plan.count({ where: { status: "ACTIVE", startsAt: { gte: now } } }),
      prisma.plan.count({ where: { status: "CANCELLED" } }),
      prisma.plan.count(),
    ]);
    return { total, live, completed: total - live - cancelled, cancelled };
  },

  /** Newest events across the app: plans, sign-ups, join requests, matches and reports. */
  async activity(limit: number): Promise<ActivityItem[]> {
    const [plans, users, requests, matches, reports] = await Promise.all([
      prisma.plan.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { id: true, title: true, status: true, startsAt: true, createdAt: true, organizerId: true },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { ...actorSelect, createdAt: true, location: true, profileCompleted: true },
      }),
      prisma.planRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { id: true, status: true, createdAt: true, requesterId: true, planId: true },
      }),
      prisma.match.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { id: true, createdAt: true, organizerId: true, participantId: true, planId: true },
      }),
      prisma.report.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { id: true, reason: true, status: true, createdAt: true, reporterId: true, reportedUserId: true },
      }),
    ]);

    const [actorOf, planTitle] = await Promise.all([
      loadActors([
        ...plans.map((plan) => plan.organizerId),
        ...requests.map((request) => request.requesterId),
        ...matches.flatMap((match) => [match.organizerId, match.participantId]),
        ...reports.flatMap((report) => [report.reporterId, report.reportedUserId]),
      ]),
      loadPlanTitles([...requests.map((request) => request.planId), ...matches.map((match) => match.planId)]),
    ]);

    const items: ActivityItem[] = [
      ...plans.map((plan) => ({
        id: `plan-${plan.id}`,
        type: "PLAN" as const,
        actor: actorOf(plan.organizerId),
        action: "created a new plan",
        detail: plan.title,
        status: planStatus(plan.status, plan.startsAt),
        at: plan.createdAt,
        href: "/admin/plans",
      })),
      ...users.map((user) => ({
        id: `user-${user.id}`,
        type: "USER" as const,
        actor: actor(user),
        action: "joined WhyNot",
        detail: user.location ? `From ${user.location}` : user.profileCompleted ? "Profile completed" : "Profile not finished yet",
        status: { label: "New user", tone: "purple" as const },
        at: user.createdAt,
        href: "/admin/users",
      })),
      ...requests.map((request) => ({
        id: `request-${request.id}`,
        type: "REQUEST" as const,
        actor: actorOf(request.requesterId),
        action: "asked to join a plan",
        detail: planTitle(request.planId),
        status:
          request.status === "ACCEPTED"
            ? { label: "Accepted", tone: "green" as const }
            : request.status === "PENDING"
              ? { label: "Pending", tone: "blue" as const }
              : { label: "Closed", tone: "gray" as const },
        at: request.createdAt,
        href: "/admin/plans",
      })),
      ...matches.map((match) => ({
        id: `match-${match.id}`,
        type: "MATCH" as const,
        actor: actorOf(match.organizerId),
        action: `matched with ${actorOf(match.participantId).name.split(" ")[0]}`,
        detail: planTitle(match.planId),
        status: { label: "Matched", tone: "coral" as const },
        at: match.createdAt,
        href: "/admin/plans",
      })),
      ...reports.map((report) => ({
        id: `report-${report.id}`,
        type: "REPORT" as const,
        actor: actorOf(report.reporterId),
        action: `reported ${actorOf(report.reportedUserId).name}`,
        detail: reasonLabel(report.reason),
        status: report.status === "OPEN" ? { label: "Open report", tone: "red" as const } : { label: "Reviewed", tone: "gray" as const },
        at: report.createdAt,
        href: "/admin/reports",
      })),
    ];
    return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
  },

  /** Plans for the admin list, newest first. */
  async plans(filter: { status?: "LIVE" | "MATCHED" | "ENDED" | "CANCELLED"; q?: string }) {
    const now = new Date();
    const statusWhere: Prisma.PlanWhereInput =
      filter.status === "LIVE"
        ? { status: "ACTIVE", startsAt: { gte: now } }
        : filter.status === "MATCHED"
          ? { status: "MATCHED" }
          : filter.status === "CANCELLED"
            ? { status: "CANCELLED" }
            : filter.status === "ENDED"
              ? { OR: [{ status: "COMPLETED" }, { status: "ACTIVE", startsAt: { lt: now } }] }
              : {};
    const search: Prisma.PlanWhereInput = filter.q
      ? {
          OR: [
            { title: { contains: filter.q, mode: "insensitive" } },
            { city: { contains: filter.q, mode: "insensitive" } },
          ],
        }
      : {};

    const plans = await prisma.plan.findMany({
      where: { AND: [statusWhere, search] },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        category: true,
        city: true,
        startsAt: true,
        status: true,
        createdAt: true,
        photos: true,
        organizerId: true,
        _count: { select: { requests: true } },
      },
    });
    const actorOf = await loadActors(plans.map((plan) => plan.organizerId));
    return plans.map(({ organizerId, _count, status, startsAt, ...plan }) => ({
      ...plan,
      startsAt,
      organizer: actorOf(organizerId),
      requests: _count.requests,
      state: planStatus(status, startsAt),
    }));
  },
};
