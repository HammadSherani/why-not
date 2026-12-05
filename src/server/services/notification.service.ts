import { prisma } from "@/lib/prisma";
import { chatService } from "@/server/services/chat.service";
import { blockedUserIds } from "@/server/services/safety.service";

/** Recently accepted requests stay in the list this long. */
const MATCH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 20;

const personSelect = { id: true, firstName: true, avatar: true } as const;

/**
 * The header's bell, built from existing data (no notification table):
 * join requests waiting on your plans, and your requests that were accepted.
 */
export const notificationService = {
  async summary(userId: string) {
    const now = new Date();
    const [user, blocked, conversations] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { notificationsSeenAt: true } }),
      blockedUserIds(userId),
      chatService.listMatches(userId),
    ]);

    const [requests, matches] = await Promise.all([
      prisma.planRequest.findMany({
        where: {
          status: "PENDING",
          requesterId: { notIn: blocked },
          plan: { organizerId: userId, status: "ACTIVE", startsAt: { gte: now } },
        },
        select: {
          id: true,
          createdAt: true,
          plan: { select: { id: true, title: true } },
          requester: { select: personSelect },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_ITEMS,
      }),
      prisma.match.findMany({
        where: {
          participantId: userId,
          organizerId: { notIn: blocked },
          createdAt: { gte: new Date(now.getTime() - MATCH_WINDOW_MS) },
        },
        select: {
          id: true,
          createdAt: true,
          plan: { select: { id: true, title: true } },
          organizer: { select: personSelect },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_ITEMS,
      }),
    ]);

    const items = [
      ...requests.map((request) => ({
        type: "REQUEST" as const,
        id: request.id,
        createdAt: request.createdAt,
        plan: request.plan,
        user: request.requester,
      })),
      ...matches.map((match) => ({
        type: "MATCH" as const,
        id: match.id,
        createdAt: match.createdAt,
        plan: match.plan,
        user: match.organizer,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, MAX_ITEMS);

    const seenAt = user?.notificationsSeenAt;
    return {
      items,
      unseen: items.filter((item) => !seenAt || item.createdAt > seenAt).length,
      unreadMessages: conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0),
    };
  },

  async markSeen(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { notificationsSeenAt: new Date() } });
  },
};
