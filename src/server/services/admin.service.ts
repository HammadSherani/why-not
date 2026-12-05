import type { Prisma } from "@prisma/client";
import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import { notDeleted } from "@/server/services/user.service";
import type { ResolveReportInput } from "@/server/validations/admin.schema";

const userNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "USER_NOT_FOUND", "This user could not be found");

/** Any real date: matches set dates only (null and missing fields never compare greater). */
const isSetDate = { gt: new Date(0) };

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
      prisma.user.count({ where: { suspendedAt: isSetDate } }),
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

  /** Selfies waiting for review, oldest first, with the profile photos to compare against. */
  listVerifications() {
    return prisma.user.findMany({
      where: { AND: [notDeleted, { verificationStatus: "PENDING" }] },
      select: { ...adminUserSelect, selfie: true, photos: true, birthDate: true, updatedAt: true },
      orderBy: { updatedAt: "asc" },
      take: 50,
    });
  },

  async decideVerification(userId: string, decision: "APPROVE" | "REJECT") {
    if (!isObjectId(userId)) throw userNotFound();
    const result = await prisma.user.updateMany({
      where: { id: userId, verificationStatus: "PENDING" },
      data: { verificationStatus: decision === "APPROVE" ? "VERIFIED" : "REJECTED" },
    });
    if (result.count === 0) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "NOT_PENDING", "This verification is no longer pending");
    }
  },

  /** Search by name, email or username; newest first. Deleted accounts are included (and flagged). */
  async searchUsers(q?: string) {
    const contains = (field: "firstName" | "lastName" | "email" | "username") => ({
      [field]: { contains: q, mode: "insensitive" as const },
    });
    const users = await prisma.user.findMany({
      where: q ? { OR: [contains("firstName"), contains("lastName"), contains("email"), contains("username")] } : {},
      select: { ...adminUserSelect, _count: { select: { plans: true, reportsReceived: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return users.map(({ _count, ...user }) => ({ ...user, plansCount: _count.plans, reportsCount: _count.reportsReceived }));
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
      select: { role: true, deletedAt: true, suspendedAt: true },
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
        data: { suspendedAt: new Date(), suspendedReason: reason, tokenVersion: { increment: 1 } },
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
  },

  /** Lets the user sign in again. Cancelled plans stay cancelled. */
  async unsuspendUser(userId: string) {
    if (!isObjectId(userId)) throw userNotFound();
    const result = await prisma.user.updateMany({
      where: { id: userId, suspendedAt: isSetDate },
      data: { suspendedAt: null, suspendedReason: null },
    });
    if (result.count === 0) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "NOT_SUSPENDED", "This account is not suspended");
    }
  },
};
