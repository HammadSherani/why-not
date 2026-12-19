import type { NotificationType, Prisma } from "@prisma/client";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { pushEnabled, sendPush } from "@/server/push";
import { chatService } from "@/server/services/chat.service";

const LIST_SIZE = 20;
const PAGE_SIZE = 30;

const itemSelect = {
  id: true,
  type: true,
  title: true,
  body: true,
  link: true,
  readAt: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect;

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}

/** Unread = readAt is null or was never set (MongoDB leaves unset optional fields out). */
const unread = { OR: [{ readAt: null }, { readAt: { isSet: false } }] } satisfies Prisma.NotificationWhereInput;

/** Pushes the notification to the user's browsers if their settings allow it. */
async function pushIfWanted(input: NewNotification) {
  if (!pushEnabled()) return;
  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { notifications: true } });
  const settings = user?.notifications;
  if (!settings?.push) return;
  if (input.type === "REQUEST_ACCEPTED" && !settings.newMatches) return;
  await sendPush(input.userId, { title: input.title, body: input.body, link: input.link, tag: input.type });
}

/** Runs the push after the response is sent, so a slow push never delays the action. */
function schedulePush(input: NewNotification) {
  const task = () => pushIfWanted(input).catch((error) => console.error("Could not send push", error));
  try {
    after(task);
  } catch {
    void task(); // outside a request (scripts): just send it
  }
}

/**
 * Stored in-app notifications. They are created by the service that performs the action
 * (KYC decision, join request, accept, decline) and delivered by polling — no sockets on Vercel — plus a web push (Firebase) when enabled.
 */
export const notificationService = {
  async create(input: NewNotification) {
    await prisma.notification.create({ data: input });
    schedulePush(input);
  },

  /** Notifying must never break the action that caused it. */
  async createSafely(input: NewNotification) {
    try {
      await notificationService.create(input);
    } catch (error) {
      console.error("Could not create notification", error);
    }
  },

  /** The bell: newest notifications, the unread count, and unread chat messages. */
  async summary(userId: string, includeChat: boolean) {
    const [items, unreadCount, conversations] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        select: itemSelect,
        orderBy: { createdAt: "desc" },
        take: LIST_SIZE,
      }),
      prisma.notification.count({ where: { userId, ...unread } }),
      includeChat ? chatService.listMatches(userId) : Promise.resolve([]),
    ]);
    return {
      items,
      unread: unreadCount,
      unreadMessages: conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0),
    };
  },

  /** Full list for the notifications page, newest first; `before` is the last item's createdAt. */
  async list(userId: string, before?: Date) {
    const items = await prisma.notification.findMany({
      where: { userId, ...(before && { createdAt: { lt: before } }) },
      select: itemSelect,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE + 1,
    });
    return { items: items.slice(0, PAGE_SIZE), hasMore: items.length > PAGE_SIZE };
  },

  /** Marks one notification (or all, without `id`) as read. Only the owner's own notifications. */
  async markRead(userId: string, id?: string) {
    await prisma.notification.updateMany({
      where: { userId, ...unread, ...(id && { id }) },
      data: { readAt: new Date() },
    });
  },
};
