import type { Prisma } from "@prisma/client";
import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import { schedulePush } from "@/server/push";
import { blockState } from "@/server/services/safety.service";
import type { MessagesQuery, SendMessageInput } from "@/server/validations/chat.schema";

const matchNotFound = () => new ServiceError(HTTP_STATUS.NOT_FOUND, "MATCH_NOT_FOUND", "This chat could not be found");

const chatUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatar: true,
  verificationStatus: true,
  deletedAt: true,
  suspendedAt: true,
} satisfies Prisma.UserSelect;

/** A plan shared in chat is the sender's own, so its venue is shown: sharing it is the point. */
const messageSelect = {
  id: true,
  senderId: true,
  kind: true,
  text: true,
  createdAt: true,
  sharedPlan: {
    select: {
      id: true,
      organizerId: true,
      title: true,
      startsAt: true,
      venueName: true,
      venueAddress: true,
      city: true,
      photos: true,
      status: true,
    },
  },
} satisfies Prisma.MessageSelect;

type ChatUser = Prisma.UserGetPayload<{ select: typeof chatUserSelect }>;

/** `deleted` covers suspended accounts too: either way the chat is closed. */
const publicChatUser = ({ deletedAt, suspendedAt, ...user }: ChatUser) => ({
  ...user,
  deleted: deletedAt !== null || suspendedAt !== null,
});

/** The match, if `userId` is one of its two people, plus which side they are on. */
/**
 * Sets fields on one match with a single MongoDB update. Prisma's update/updateMany on MongoDB
 * wrap the write in a transaction, which fails with a write conflict when both people send or
 * read at the same moment (and the message would already be saved by then).
 */
async function setMatchFields(matchId: string, fields: Record<string, Date | string>) {
  const $set = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, value instanceof Date ? { $date: value.toISOString() } : value])
  );
  await prisma.$runCommandRaw({ update: "matches", updates: [{ q: { _id: { $oid: matchId } }, u: { $set } }] });
}

async function loadMatch(matchId: string, userId: string) {
  if (!isObjectId(matchId)) throw matchNotFound();
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      organizerId: true,
      participantId: true,
      organizer: { select: chatUserSelect },
      participant: { select: chatUserSelect },
    },
  });
  if (!match || (match.organizerId !== userId && match.participantId !== userId)) throw matchNotFound();
  const isOrganizer = match.organizerId === userId;
  return { match, isOrganizer, other: isOrganizer ? match.participant : match.organizer };
}

export const chatService = {
  /**
   * Conversations for the chat sidebar, newest activity first. A block keeps the chat and its history
   * on both sides; it only stops new messages (blockedByMe / blockedMe say which way).
   */
  async listMatches(userId: string) {
    const [matches, blocks] = await Promise.all([
      prisma.match.findMany({
        where: { OR: [{ organizerId: userId }, { participantId: userId }] },
        select: {
          id: true,
          createdAt: true,
          lastMessageAt: true,
          lastMessagePreview: true,
          organizerId: true,
          organizerLastReadAt: true,
          participantLastReadAt: true,
          plan: { select: { id: true, title: true, category: true, startsAt: true, status: true, city: true, photos: true, venueName: true } },
          organizer: { select: chatUserSelect },
          participant: { select: chatUserSelect },
        },
      }),
      prisma.block.findMany({
        where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
        select: { blockerId: true, blockedId: true },
      }),
    ]);
    const iBlocked = new Set(blocks.filter((b) => b.blockerId === userId).map((b) => b.blockedId));
    const blockedMe = new Set(blocks.filter((b) => b.blockedId === userId).map((b) => b.blockerId));

    const conversations = await Promise.all(
      matches.map(async (match) => {
        const isOrganizer = match.organizerId === userId;
        const other = isOrganizer ? match.participant : match.organizer;
        const lastReadAt = isOrganizer ? match.organizerLastReadAt : match.participantLastReadAt;
        const unreadCount = await prisma.message.count({
          where: { matchId: match.id, senderId: other.id, ...(lastReadAt && { createdAt: { gt: lastReadAt } }) },
        });
        return {
          id: match.id,
          // Where to meet is only for people still on speaking terms.
          plan: { ...match.plan, photos: match.plan.photos.slice(0, 1), venueName: blockedMe.has(other.id) ? null : match.plan.venueName },
          isOrganizer,
          otherUser: publicChatUser(other),
          lastMessageAt: match.lastMessageAt,
          lastMessagePreview: match.lastMessagePreview,
          unreadCount,
          blockedByMe: iBlocked.has(other.id),
          blockedMe: blockedMe.has(other.id),
          createdAt: match.createdAt,
        };
      })
    );

    const activity = (c: { lastMessageAt: Date | null; createdAt: Date }) => (c.lastMessageAt ?? c.createdAt).getTime();
    return conversations.filter((c) => c !== null).sort((a, b) => activity(b) - activity(a));
  },

  async listMessages(matchId: string, userId: string, query: MessagesQuery) {
    // History stays readable after a block, either way; only sending stops.
    await loadMatch(matchId, userId);

    if (query.after) {
      // Polling: `gte` so a message sharing the last one's millisecond is never skipped; the client dedupes by id.
      return prisma.message.findMany({
        where: { matchId, createdAt: { gte: query.after } },
        select: messageSelect,
        orderBy: { createdAt: "asc" },
        take: query.limit,
      });
    }

    const latest = await prisma.message.findMany({
      where: { matchId, ...(query.before && { createdAt: { lt: query.before } }) },
      select: messageSelect,
      orderBy: { createdAt: "desc" },
      take: query.limit,
    });
    return latest.reverse();
  },

  async sendMessage(matchId: string, userId: string, input: SendMessageInput) {
    const { match, isOrganizer, other } = await loadMatch(matchId, userId);

    const blocks = await blockState(userId, other.id);
    if (blocks.blockedByMe) {
      throw new ServiceError(HTTP_STATUS.FORBIDDEN, "BLOCKED", "Unblock this person to send a message");
    }
    if (blocks.blockedMe) {
      throw new ServiceError(HTTP_STATUS.FORBIDDEN, "BLOCKED_YOU", `${other.firstName} has blocked you, so you can't send messages here`);
    }
    if (other.deletedAt || other.suspendedAt) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "USER_UNAVAILABLE", "This account is no longer available");
    }

    let preview: string;
    if (input.kind === "PLAN") {
      const plan = await prisma.plan.findUnique({
        where: { id: input.planId },
        select: { organizerId: true, status: true, startsAt: true, title: true },
      });
      if (!plan || plan.organizerId !== userId || plan.status !== "ACTIVE" || plan.startsAt < new Date()) {
        throw new ServiceError(HTTP_STATUS.BAD_REQUEST, "INVALID_PLAN", "You can only share your own upcoming plans");
      }
      preview = `📍 Shared a plan: ${plan.title}`;
    } else {
      preview = input.text.length > 100 ? `${input.text.slice(0, 99)}…` : input.text;
    }

    const message = await prisma.message.create({
      data: {
        matchId,
        senderId: userId,
        kind: input.kind,
        text: input.kind === "TEXT" ? input.text : null,
        sharedPlanId: input.kind === "PLAN" ? input.planId : null,
      },
      select: messageSelect,
    });
    await setMatchFields(matchId, {
      lastMessageAt: message.createdAt,
      lastMessagePreview: preview,
      // Your own message means you've seen everything before it.
      [isOrganizer ? "organizerLastReadAt" : "participantLastReadAt"]: message.createdAt,
    });
    // The text stays in the app: a push shows on lock screens. One alert per chat, replaced by the next.
    const sender = isOrganizer ? match.organizer : match.participant;
    schedulePush(
      other.id,
      { title: sender.firstName, body: "Sent you a message", link: `/chat?match=${matchId}`, tag: `chat-${matchId}` },
      "chatMessages"
    );
    return message;
  },

  async markRead(matchId: string, userId: string) {
    const { isOrganizer } = await loadMatch(matchId, userId);
    await setMatchFields(matchId, { [isOrganizer ? "organizerLastReadAt" : "participantLastReadAt"]: new Date() });
  },
};
