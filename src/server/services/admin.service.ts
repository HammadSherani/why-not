import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import { hashPassword } from "@/server/auth/password";
import { notDeleted, userService } from "@/server/services/user.service";
import type { ResolveReportInput, TrashQuery, UsersQuery, VerificationDecisionInput } from "@/server/validations/admin.schema";
import { notificationService } from "@/server/services/notification.service";
import { sendKycDecisionEmail } from "@/server/mail/kyc";
import { sendAccountStatusEmail } from "@/server/mail/account";
import { destroyImages } from "@/server/cloudinary";
import { kycReasonLabel } from "@/lib/kyc";

const USERS_PAGE_SIZE = 20;

const userNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "USER_NOT_FOUND", "This user could not be found");

/** Any real date: matches set dates only (null and missing fields never compare greater). */
const isSetDate = { gt: new Date(0) };

/** Soft-deleted accounts still in Trash (not permanently purged). */
const notPurged: Prisma.UserWhereInput = { OR: [{ purgedAt: null }, { purgedAt: { isSet: false } }] };
const inTrash: Prisma.UserWhereInput = { AND: [{ deletedAt: isSetDate }, notPurged] };

/** Admins see contact details; never password hashes or tokens. */
const adminUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  username: true,
  avatar: true,
  role: true,
  verificationStatus: true,
  suspendedAt: true,
  suspendedReason: true,
  deletedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const CONTEXT_MESSAGES = 20;

export const adminService = {
  async stats() {
    const now = new Date();
    const [openReports, pendingVerifications, users, suspended, activePlans, matches] = await Promise.all([
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.user.count({ where: { AND: [notDeleted, { verificationStatus: "PENDING" }] } }),
      prisma.user.count({ where: notDeleted }),
      prisma.user.count({ where: { AND: [notDeleted, { suspendedAt: isSetDate }] } }),
      prisma.plan.count({ where: { status: "ACTIVE", startsAt: { gte: now } } }),
      prisma.match.count(),
    ]);
    return { openReports, pendingVerifications, users, suspended, activePlans, matches };
  },

  /** Reports by status, newest first, with the chat they came from (last messages) for context. */
  async listReports(status: "OPEN" | "REVIEWED" | "ACTIONED" | "DISMISSED") {
    const reports = await prisma.report.findMany({
      where: { status },
      select: {
        id: true,
        reason: true,
        details: true,
        status: true,
        createdAt: true,
        reviewedAt: true,
        resolutionNote: true,
        matchId: true,
        reporter: { select: adminUserSelect },
        reportedUser: { select: adminUserSelect },
        match: { select: { plan: { select: { id: true, title: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const reportedIds = [...new Set(reports.map((report) => report.reportedUser.id))];
    const counts = await prisma.report.groupBy({
      by: ["reportedUserId"],
      where: { reportedUserId: { in: reportedIds } },
      _count: { _all: true },
    });

    return Promise.all(
      reports.map(async ({ match, ...report }) => ({
        ...report,
        plan: match?.plan ?? null,
        reportsAgainstUser: counts.find((row) => row.reportedUserId === report.reportedUser.id)?._count._all ?? 1,
        messages: report.matchId
          ? (
              await prisma.message.findMany({
                where: { matchId: report.matchId },
                select: { id: true, senderId: true, kind: true, text: true, createdAt: true },
                orderBy: { createdAt: "desc" },
                take: CONTEXT_MESSAGES,
              })
            ).reverse()
          : [],
      }))
    );
  },

  async resolveReport(reportId: string, adminId: string, input: ResolveReportInput) {
    const notFound = new ServiceError(HTTP_STATUS.NOT_FOUND, "REPORT_NOT_FOUND", "This report could not be found");
    if (!isObjectId(reportId)) throw notFound;
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: { status: true, reason: true, reportedUserId: true },
    });
    if (!report) throw notFound;
    if (report.status !== "OPEN") {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "REPORT_CLOSED", "This report has already been handled");
    }

    const review = { reviewedById: adminId, reviewedAt: new Date(), resolutionNote: input.note || null };

    if (input.action === "SUSPEND") {
      // Already suspended (e.g. from another report): just close the reports, keep the first reason.
      const target = await prisma.user.findUnique({ where: { id: report.reportedUserId }, select: { suspendedAt: true } });
      if (!target?.suspendedAt) {
        await this.suspendUser(report.reportedUserId, adminId, input.note || `Reported: ${report.reason}`);
      }
      // One decision closes every open report about this person.
      await prisma.report.updateMany({
        where: { reportedUserId: report.reportedUserId, status: "OPEN" },
        data: { ...review, status: "ACTIONED" },
      });
      return;
    }

    await prisma.report.update({
      where: { id: reportId },
      data: { ...review, status: input.action === "DISMISS" ? "DISMISSED" : "REVIEWED" },
    });
  },

  /**
   * KYC queue by status (pending: oldest first; decided: newest first), with the profile photos to
   * compare against and every earlier submission for context.
   */
  async listVerifications(status: "PENDING" | "VERIFIED" | "REJECTED") {
    const users = await prisma.user.findMany({
      where: { AND: [notDeleted, { verificationStatus: status }, { role: "USER" }] },
      select: { ...adminUserSelect, selfie: true, photos: true, birthDate: true, updatedAt: true },
      orderBy: { updatedAt: status === "PENDING" ? "asc" : "desc" },
      take: 50,
    });
    const submissions = await prisma.kycSubmission.findMany({
      where: { userId: { in: users.map((user) => user.id) } },
      select: { id: true, userId: true, selfie: true, status: true, rejectReason: true, rejectNote: true, reviewedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return users.map((user) => {
      const own = submissions.filter((submission) => submission.userId === user.id);
      const [latest, ...earlier] = own;
      return {
        ...user,
        submittedAt: latest?.createdAt ?? user.updatedAt,
        reviewedAt: latest?.reviewedAt ?? null,
        rejectReason: latest?.rejectReason ?? null,
        rejectNote: latest?.rejectNote ?? null,
        history: earlier.map((submission) => ({
          id: submission.id,
          selfie: submission.selfie,
          status: submission.status,
          rejectReason: submission.rejectReason,
          rejectNote: submission.rejectNote,
          reviewedAt: submission.reviewedAt,
          createdAt: submission.createdAt,
        })),
      };
    });
  },

  /**
   * Approves or rejects the pending KYC selfie. The user is told in-app and by email; a rejection
   * carries the reason (and note) so they know what to fix before resubmitting.
   */
  async decideVerification(userId: string, adminId: string, input: VerificationDecisionInput) {
    if (!isObjectId(userId)) throw userNotFound();
    const approved = input.decision === "APPROVE";
    const reason = input.decision === "REJECT" ? input.reason : null;
    const note = input.decision === "REJECT" ? input.note || null : null;
    const now = new Date();

    const user = await prisma.$transaction(async (tx) => {
      const found = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true, firstName: true, selfie: true, verificationStatus: true, deletedAt: true },
      });
      if (!found || found.deletedAt) throw userNotFound();
      if (found.verificationStatus !== "PENDING") {
        throw new ServiceError(HTTP_STATUS.CONFLICT, "NOT_PENDING", "This verification is no longer pending");
      }
      const status = approved ? "VERIFIED" : "REJECTED";
      await tx.user.update({ where: { id: userId }, data: { verificationStatus: status } });

      const decision = { status, rejectReason: reason, rejectNote: note, reviewedById: adminId, reviewedAt: now } as const;
      const latest = await tx.kycSubmission.findFirst({
        where: { userId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (latest) {
        await tx.kycSubmission.update({ where: { id: latest.id }, data: decision });
      } else if (found.selfie) {
        // Submitted before KYC history existed: record it now so the decision is kept.
        await tx.kycSubmission.create({ data: { userId, selfie: found.selfie, ...decision } });
      }
      return found;
    });

    await notificationService.createSafely(
      approved
        ? {
            userId,
            type: "KYC_APPROVED",
            title: "You're verified!",
            body: "Your identity is verified. You now have full access — go find your first plan.",
            link: "/discover",
          }
        : {
            userId,
            type: "KYC_REJECTED",
            title: "Verification not approved",
            body: `${kycReasonLabel(reason)}.${note ? ` ${note}` : ""} Please submit a new selfie.`,
            link: "/verification",
          }
    );
    try {
      await sendKycDecisionEmail({ to: user.email, firstName: user.firstName, approved, reason, note });
    } catch (error) {
      // The decision and in-app notification stand even if the email fails.
      console.error("KYC decision email failed", error);
    }
  },

  /**
   * Users for the admin table: search by name, email or username, filter by account state,
   * newest first, 20 per page. The admin account itself is not listed. Counts per state feed the tabs.
   */
  async searchUsers({ q, status, page, sort, joined }: UsersQuery) {
    const contains = (field: "firstName" | "lastName" | "email" | "username") => ({
      [field]: { contains: q, mode: "insensitive" as const },
    });
    const search: Prisma.UserWhereInput = q
      ? { OR: [contains("firstName"), contains("lastName"), contains("email"), contains("username")] }
      : {};
    const active: Prisma.UserWhereInput = { OR: [{ suspendedAt: null }, { suspendedAt: { isSet: false } }] };
    const byStatus: Record<UsersQuery["status"], Prisma.UserWhereInput> = {
      ALL: {},
      VERIFIED: { AND: [active, { verificationStatus: "VERIFIED" }] },
      PENDING: { AND: [active, { verificationStatus: "PENDING" }] },
      REJECTED: { AND: [active, { verificationStatus: "REJECTED" }] },
      UNVERIFIED: { AND: [active, { verificationStatus: "NONE" }] },
      SUSPENDED: { suspendedAt: isSetDate },
    };
    const joinedSince: Prisma.UserWhereInput =
      joined === "ANY" ? {} : { createdAt: { gte: new Date(Date.now() - Number(joined) * 24 * 60 * 60 * 1000) } };
    const base: Prisma.UserWhereInput = { AND: [notDeleted, { role: "USER" }, search, joinedSince] };
    const orderBy: Record<UsersQuery["sort"], Prisma.UserOrderByWithRelationInput[]> = {
      NEWEST: [{ createdAt: "desc" }],
      OLDEST: [{ createdAt: "asc" }],
      NAME_ASC: [{ firstName: "asc" }, { lastName: "asc" }],
      NAME_DESC: [{ firstName: "desc" }, { lastName: "desc" }],
    };
    const where: Prisma.UserWhereInput = { AND: [base, byStatus[status]] };

    const [users, total, ...tabCounts] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...adminUserSelect,
          location: true,
          emailVerified: true,
          _count: { select: { plans: true, reportsReceived: true } },
        },
        orderBy: orderBy[sort],
        skip: (page - 1) * USERS_PAGE_SIZE,
        take: USERS_PAGE_SIZE,
      }),
      prisma.user.count({ where }),
      ...(Object.keys(byStatus) as UsersQuery["status"][]).map((key) =>
        prisma.user.count({ where: { AND: [base, byStatus[key]] } })
      ),
    ]);
    const counts = Object.fromEntries(Object.keys(byStatus).map((key, index) => [key, tabCounts[index]]));
    return {
      users: users.map(({ _count, ...user }) => ({ ...user, plansCount: _count.plans, reportsCount: _count.reportsReceived })),
      total,
      page,
      pageSize: USERS_PAGE_SIZE,
      counts: counts as Record<UsersQuery["status"], number>,
    };
  },

  /**
   * Signs the user out everywhere, blocks sign-in, cancels their open plans (declining requests on them)
   * and withdraws their own pending requests.
   */
  async suspendUser(userId: string, adminId: string, reason: string) {
    if (!isObjectId(userId)) throw userNotFound();
    if (userId === adminId) {
      throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "SELF", "You can't suspend your own account");
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, deletedAt: true, suspendedAt: true, email: true, firstName: true },
    });
    if (!user || user.deletedAt) throw userNotFound();
    if (user.suspendedAt) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "ALREADY_SUSPENDED", "This account is already suspended");
    }
    if (user.role === "ADMIN") {
      throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "ADMIN_TARGET", "Remove the admin role before suspending");
    }

    const openPlans = await prisma.plan.findMany({
      where: { organizerId: userId, status: "ACTIVE" },
      select: { id: true },
    });
    const planIds = openPlans.map((plan) => plan.id);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        // The session is kept on purpose: every guard rejects suspended users, and the app
        // then shows them the "account inactive" screen instead of a plain sign-in page.
        data: { suspendedAt: new Date(), suspendedReason: reason },
      }),
      prisma.plan.updateMany({ where: { id: { in: planIds } }, data: { status: "CANCELLED" } }),
      prisma.planRequest.updateMany({
        where: { planId: { in: planIds }, status: "PENDING" },
        data: { status: "REJECTED" },
      }),
      prisma.planRequest.updateMany({
        where: { requesterId: userId, status: "PENDING" },
        data: { status: "CANCELLED" },
      }),
    ]);
    await sendAccountStatusEmail({ to: user.email, firstName: user.firstName, event: "DEACTIVATED", reason }).catch((error) =>
      console.error("Deactivation email failed", error)
    );
  },

  /**
   * Everything the admin needs on one user's page: profile, activity counts, recent plans and
   * the full KYC history (newest first) for reviewing the current selfie.
   */
  async userDetail(userId: string) {
    if (!isObjectId(userId)) throw userNotFound();
    const user = await prisma.user.findFirst({
      where: { AND: [{ id: userId }, notDeleted, { role: "USER" }] },
      select: {
        ...adminUserSelect,
        phone: true,
        gender: true,
        birthDate: true,
        bio: true,
        location: true,
        interests: true,
        photos: true,
        selfie: true,
        emailVerified: true,
        profileCompleted: true,
        updatedAt: true,
        _count: {
          select: {
            plans: true,
            planRequests: true,
            organizedMatches: true,
            participatedMatches: true,
            reportsReceived: true,
            reportsMade: true,
          },
        },
      },
    });
    if (!user) throw userNotFound();

    const [submissions, recentPlans] = await Promise.all([
      prisma.kycSubmission.findMany({
        where: { userId },
        select: { id: true, selfie: true, status: true, rejectReason: true, rejectNote: true, reviewedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.plan.findMany({
        where: { organizerId: userId },
        select: { id: true, title: true, category: true, status: true, startsAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

    const { _count, ...profile } = user;
    return {
      ...profile,
      counts: {
        plans: _count.plans,
        requests: _count.planRequests,
        matches: _count.organizedMatches + _count.participatedMatches,
        reportsReceived: _count.reportsReceived,
        reportsMade: _count.reportsMade,
      },
      submissions,
      recentPlans,
    };
  },

  /**
   * Soft-deletes a member's account (moves it to Trash): ends all sessions, closes open plans
   * and withdraws pending requests. Profile and photos stay intact until restored or permanently
   * deleted from Trash. The user is told by email.
   */
  async deleteUser(userId: string, adminId: string, reason?: string) {
    if (!isObjectId(userId)) throw userNotFound();
    if (userId === adminId) {
      throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "SELF", "You can't delete your own account here");
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, deletedAt: true, email: true, firstName: true },
    });
    if (!user || user.deletedAt) throw userNotFound();
    if (user.role === "ADMIN") {
      throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "ADMIN_TARGET", "The admin account can't be deleted");
    }

    await userService.deleteAccount(userId, reason?.trim() || "Deleted by admin");
    await sendAccountStatusEmail({ to: user.email, firstName: user.firstName, event: "DELETED", reason }).catch((error) =>
      console.error("Deletion email failed", error)
    );
  },

  /** Soft-deleted accounts currently sitting in Trash. */
  async listTrash({ q, page, sort }: TrashQuery) {
    const contains = (field: "firstName" | "lastName" | "email" | "username") => ({
      [field]: { contains: q, mode: "insensitive" as const },
    });
    const search: Prisma.UserWhereInput = q
      ? { OR: [contains("firstName"), contains("lastName"), contains("email"), contains("username")] }
      : {};
    const where: Prisma.UserWhereInput = { AND: [inTrash, { role: "USER" }, search] };
    const orderBy: Record<TrashQuery["sort"], Prisma.UserOrderByWithRelationInput[]> = {
      DELETED_NEWEST: [{ deletedAt: "desc" }],
      DELETED_OLDEST: [{ deletedAt: "asc" }],
      NAME_ASC: [{ firstName: "asc" }, { lastName: "asc" }],
      NAME_DESC: [{ firstName: "desc" }, { lastName: "desc" }],
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...adminUserSelect,
          location: true,
          deletedReason: true,
          _count: { select: { plans: true, reportsReceived: true } },
        },
        orderBy: orderBy[sort],
        skip: (page - 1) * USERS_PAGE_SIZE,
        take: USERS_PAGE_SIZE,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users: users.map(({ _count, ...user }) => ({
        ...user,
        plansCount: _count.plans,
        reportsCount: _count.reportsReceived,
      })),
      total,
      page,
      pageSize: USERS_PAGE_SIZE,
    };
  },

  /** Restores a soft-deleted account from Trash and brings back its upcoming cancelled plans. */
  async restoreUser(userId: string) {
    if (!isObjectId(userId)) throw userNotFound();
    const user = await prisma.user.findFirst({
      where: { AND: [{ id: userId }, inTrash, { role: "USER" }] },
      select: { deletedAt: true, email: true, firstName: true },
    });
    if (!user || !user.deletedAt) throw userNotFound();

    const deletedSince = new Date(user.deletedAt.getTime() - 1000);
    await prisma.$transaction([
      prisma.plan.updateMany({
        where: { organizerId: userId, status: "CANCELLED", updatedAt: { gte: deletedSince }, startsAt: { gt: new Date() } },
        data: { status: "ACTIVE" },
      }),
      prisma.user.update({ where: { id: userId }, data: { deletedAt: null, deletedReason: null } }),
    ]);

    await sendAccountStatusEmail({ to: user.email, firstName: user.firstName, event: "REACTIVATED" }).catch((error) =>
      console.error("Restore email failed", error)
    );
  },

  /**
   * Permanently deletes a trashed account and everything they made. If they were part of any match,
   * message, report or block, the user stub is anonymized and marked purged so chat/report history
   * keeps valid references; otherwise the user record is removed completely.
   */
  async permanentlyDeleteUser(userId: string) {
    if (!isObjectId(userId)) throw userNotFound();
    const user = await prisma.user.findFirst({
      where: { AND: [{ id: userId }, inTrash, { role: "USER" }] },
      select: {
        avatar: true,
        photos: true,
        selfie: true,
        _count: {
          select: {
            organizedMatches: true,
            participatedMatches: true,
            messages: true,
            reportsMade: true,
            reportsReceived: true,
            blocksMade: true,
            blocksReceived: true,
          },
        },
      },
    });
    if (!user) throw userNotFound();

    const plans = await prisma.plan.findMany({
      where: { organizerId: userId },
      select: { id: true, photos: true, _count: { select: { matches: true, sharedMessages: true } } },
    });
    const removable = plans.filter((plan) => plan._count.matches === 0 && plan._count.sharedMessages === 0);
    const removableIds = removable.map((plan) => plan.id);
    const keptIds = plans.filter((plan) => !removableIds.includes(plan.id)).map((plan) => plan.id);
    const matchedRequestIds = (
      await prisma.match.findMany({ where: { participantId: userId }, select: { requestId: true } })
    ).map((match) => match.requestId);
    const selfies = await prisma.kycSubmission.findMany({ where: { userId }, select: { selfie: true } });

    await prisma.$transaction([
      prisma.planRequest.deleteMany({ where: { planId: { in: removableIds } } }),
      prisma.planSkip.deleteMany({ where: { planId: { in: removableIds } } }),
      prisma.plan.deleteMany({ where: { id: { in: removableIds } } }),
      prisma.plan.updateMany({ where: { id: { in: keptIds }, status: "ACTIVE" }, data: { status: "CANCELLED" } }),
      prisma.planRequest.updateMany({ where: { planId: { in: keptIds }, status: "PENDING" }, data: { status: "REJECTED" } }),
      prisma.planRequest.deleteMany({ where: { requesterId: userId, id: { notIn: matchedRequestIds } } }),
      prisma.planSkip.deleteMany({ where: { userId } }),
      prisma.notification.deleteMany({ where: { userId } }),
      prisma.kycSubmission.deleteMany({ where: { userId } }),
      prisma.pushDevice.deleteMany({ where: { userId } }),
    ]);

    const keepStub =
      user._count.organizedMatches > 0 ||
      user._count.participatedMatches > 0 ||
      user._count.messages > 0 ||
      user._count.reportsMade > 0 ||
      user._count.reportsReceived > 0 ||
      user._count.blocksMade > 0 ||
      user._count.blocksReceived > 0;

    if (keepStub) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          purgedAt: new Date(),
          deletedReason: null,
          email: `deleted+${userId}@deleted.invalid`,
          passwordHash: await hashPassword(randomUUID()),
          firstName: "Deleted",
          lastName: "User",
          username: null,
          phone: null,
          bio: null,
          location: null,
          birthDate: null,
          interests: { set: [] },
          socialLinks: { unset: true },
          avatar: { unset: true },
          photos: { set: [] },
          selfie: { unset: true },
          tokenVersion: { increment: 1 },
        },
      });
    } else {
      await prisma.user.delete({ where: { id: userId } });
    }

    const profileIds = [user.avatar, ...user.photos].filter((p): p is { url: string; publicId: string } => !!p).map((p) => p.publicId);
    const selfieIds = [user.selfie?.publicId, ...selfies.map((submission) => submission.selfie.publicId)].filter(
      (id): id is string => !!id
    );
    await destroyImages(profileIds, "profile").catch(() => {});
    await destroyImages(removable.flatMap((plan) => plan.photos.map((photo) => photo.publicId)), "plan").catch(() => {});
    await destroyImages([...new Set(selfieIds)], "selfie").catch(() => {});
  },

  /**
   * Lets the user sign in again. Upcoming plans that were switched off by the deactivation come
   * back live; plans whose time has passed stay cancelled. The user is told by email.
   */
  async unsuspendUser(userId: string) {
    if (!isObjectId(userId)) throw userNotFound();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { suspendedAt: true, deletedAt: true, email: true, firstName: true },
    });
    if (!user || user.deletedAt) throw userNotFound();
    if (!user.suspendedAt) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "NOT_SUSPENDED", "This account is not suspended");
    }
    // Plans cancelled at (or after) the moment of deactivation were switched off by it: the user
    // couldn't touch them while inactive. A second of slack covers the separate writes.
    const switchedOffSince = new Date(user.suspendedAt.getTime() - 1000);
    await prisma.$transaction([
      prisma.plan.updateMany({
        where: { organizerId: userId, status: "CANCELLED", updatedAt: { gte: switchedOffSince }, startsAt: { gt: new Date() } },
        data: { status: "ACTIVE" },
      }),
      prisma.user.update({ where: { id: userId }, data: { suspendedAt: null, suspendedReason: null } }),
    ]);
    await sendAccountStatusEmail({ to: user.email, firstName: user.firstName, event: "REACTIVATED" }).catch((error) =>
      console.error("Reactivation email failed", error)
    );
  },
};
