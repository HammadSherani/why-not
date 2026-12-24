import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import { notificationService } from "@/server/services/notification.service";
import type { ReportInput } from "@/server/validations/chat.schema";

const userNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "USER_NOT_FOUND", "This user could not be found");

/** User ids hidden from `userId` in either direction because of a block. */
export async function blockedUserIds(userId: string) {
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return blocks.map((block) => (block.blockerId === userId ? block.blockedId : block.blockerId));
}

/** Blocks between two users, by direction. */
export async function blockState(userId: string, otherId: string) {
  const blocks = await prisma.block.findMany({
    where: {
      OR: [
        { blockerId: userId, blockedId: otherId },
        { blockerId: otherId, blockedId: userId },
      ],
    },
    select: { blockerId: true },
  });
  return {
    blockedByMe: blocks.some((block) => block.blockerId === userId),
    blockedMe: blocks.some((block) => block.blockerId === otherId),
  };
}

const NOTIFY_AGAIN_AFTER_MS = 24 * 60 * 60 * 1000;

/** Tells the blocked person, without spamming them if someone blocks, unblocks and blocks again. */
async function notifyBlocked(blockerId: string, blockedId: string) {
  try {
    const blocker = await prisma.user.findUnique({ where: { id: blockerId }, select: { firstName: true } });
    const title = `${blocker?.firstName || "Someone"} blocked you`;
    const recent = await prisma.notification.findFirst({
      where: { userId: blockedId, type: "USER_BLOCKED", title, createdAt: { gte: new Date(Date.now() - NOTIFY_AGAIN_AFTER_MS) } },
      select: { id: true },
    });
    if (recent) return;
    await notificationService.createSafely({
      userId: blockedId,
      type: "USER_BLOCKED",
      title,
      body: "You won't see their plans or profile anymore, and you can't message them.",
      link: "/notifications",
    });
  } catch (error) {
    console.error("Could not notify the blocked user", error);
  }
}

async function assertOtherUser(userId: string, targetId: string) {
  if (targetId === userId) throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "SELF", "You can't do that to yourself");
  if (!isObjectId(targetId)) throw userNotFound();
  const exists = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!exists) throw userNotFound();
}

export const safetyService = {
  async listBlocked(userId: string) {
    const blocks = await prisma.block.findMany({
      where: { blockerId: userId },
      select: {
        createdAt: true,
        blocked: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return blocks.map((block) => ({ ...block.blocked, blockedAt: block.createdAt }));
  },

  /**
   * Idempotent. Blocked users disappear from each other's Discover, plans and profiles and can no
   * longer message. The blocked person is told once (not again for a re-block within a day).
   */
  async block(userId: string, targetId: string) {
    await assertOtherUser(userId, targetId);
    const existing = await prisma.block.findUnique({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
      select: { id: true },
    });
    if (existing) return;
    await prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
      create: { blockerId: userId, blockedId: targetId },
      update: {},
    });
    await notifyBlocked(userId, targetId);
  },

  async unblock(userId: string, targetId: string) {
    if (!isObjectId(targetId)) return;
    await prisma.block.deleteMany({ where: { blockerId: userId, blockedId: targetId } });
  },

  /** Files a report for review and blocks the user straight away. */
  async report(userId: string, input: ReportInput) {
    await assertOtherUser(userId, input.userId);

    if (input.matchId) {
      const match = await prisma.match.findUnique({
        where: { id: input.matchId },
        select: { organizerId: true, participantId: true },
      });
      const people = match ? [match.organizerId, match.participantId] : [];
      if (!people.includes(userId) || !people.includes(input.userId)) {
        throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "INVALID_MATCH", "This chat does not belong to you and this user");
      }
    }

    const waiting = await prisma.report.findFirst({
      where: { reporterId: userId, reportedUserId: input.userId, status: "OPEN" },
      select: { id: true },
    });
    if (waiting) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "ALREADY_REPORTED", "You've already reported this person. Our team is reviewing it.");
    }

    await prisma.report.create({
      data: {
        reporterId: userId,
        reportedUserId: input.userId,
        matchId: input.matchId ?? null,
        reason: input.reason,
        details: input.details || null,
      },
    });
    await this.block(userId, input.userId);
  },
};
