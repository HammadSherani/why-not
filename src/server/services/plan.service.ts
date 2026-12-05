import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { destroyImages, isOwnImage } from "@/server/cloudinary";
import type { CreatePlanInput, DiscoverQuery } from "@/server/validations/plan.schema";

export class PlanError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

const notFound = () => new PlanError(404, "PLAN_NOT_FOUND", "This plan could not be found");

const organizerSelect = {
  id: true,
  firstName: true,
  avatar: true,
  verificationStatus: true,
} satisfies Prisma.UserSelect;

/** What anyone browsing may see. Venue fields are private until a match. */
const publicPlanSelect = {
  id: true,
  category: true,
  title: true,
  description: true,
  startsAt: true,
  durationMinutes: true,
  city: true,
  organizerAge: true,
  paymentSplit: true,
  dressCode: true,
  photos: true,
  status: true,
  createdAt: true,
  organizer: { select: organizerSelect },
} satisfies Prisma.PlanSelect;

/** The organizer and the matched participant also see where to meet. */
const privatePlanSelect = {
  ...publicPlanSelect,
  venueName: true,
  venueAddress: true,
} satisfies Prisma.PlanSelect;

const requesterSelect = {
  id: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  location: true,
  avatar: true,
  verificationStatus: true,
} satisfies Prisma.UserSelect;

/** User ids hidden from `userId` in either direction because of a block. */
async function blockedUserIds(userId: string) {
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return blocks.map((block) => (block.blockerId === userId ? block.blockedId : block.blockerId));
}

const isObjectId = (id: string) => /^[a-f\d]{24}$/i.test(id);

/** Local hour of a UTC date for a client whose Date#getTimezoneOffset() is `tz` minutes. */
const localHour = (date: Date, tz: number) => new Date(date.getTime() - tz * 60_000).getUTCHours();

export const planService = {
  async create(organizerId: string, input: CreatePlanInput) {
    if (!input.photos.every((photo) => isOwnImage(photo, organizerId, "plan"))) {
      throw new PlanError(400, "INVALID_PHOTO", "Photos must be uploaded through Why Not?");
    }
    return prisma.plan.create({
      data: { ...input, organizerId },
      select: privatePlanSelect,
    });
  },

  /** Organizer's own plans. "active" = upcoming and not cancelled; "previous" = everything else. */
  async listMine(organizerId: string, tab: "active" | "previous") {
    const now = new Date();
    const where: Prisma.PlanWhereInput =
      tab === "active"
        ? { organizerId, status: { in: ["ACTIVE", "MATCHED"] }, startsAt: { gte: now } }
        : { organizerId, OR: [{ startsAt: { lt: now } }, { status: { in: ["CANCELLED", "COMPLETED"] } }] };

    const plans = await prisma.plan.findMany({
      where,
      select: { ...privatePlanSelect, _count: { select: { requests: { where: { status: "PENDING" } } } } },
      orderBy: { startsAt: tab === "active" ? "asc" : "desc" },
    });
    return plans.map(({ _count, ...plan }) => ({ ...plan, pendingRequests: _count.requests }));
  },

  /**
   * One plan, shaped for who is asking:
   * organizer -> venue, stats and pending requests; matched participant -> venue; others -> public card.
   */
  async getForViewer(planId: string, viewerId: string) {
    if (!isObjectId(planId)) throw notFound();
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: { ...privatePlanSelect, viewCount: true, organizerId: true },
    });
    if (!plan) throw notFound();

    const { venueName, venueAddress, viewCount, organizerId, ...publicPlan } = plan;

    if (organizerId === viewerId) {
      const [requests, counts] = await Promise.all([
        prisma.planRequest.findMany({
          where: { planId, status: "PENDING" },
          select: { id: true, message: true, createdAt: true, requester: { select: requesterSelect } },
          orderBy: { createdAt: "asc" },
        }),
        prisma.planRequest.groupBy({ by: ["status"], where: { planId }, _count: { _all: true } }),
      ]);
      const count = (status: string) => counts.find((row) => row.status === status)?._count._all ?? 0;
      return {
        role: "organizer" as const,
        plan: { ...publicPlan, venueName, venueAddress },
        stats: {
          views: viewCount,
          likes: counts.reduce((sum, row) => sum + row._count._all, 0),
          pending: count("PENDING"),
          accepted: count("ACCEPTED"),
        },
        requests,
      };
    }

    const match = await prisma.match.findFirst({ where: { planId, participantId: viewerId }, select: { id: true } });
    if (match) {
      return { role: "participant" as const, plan: { ...publicPlan, venueName, venueAddress }, matchId: match.id };
    }

    const blocked = await blockedUserIds(viewerId);
    if (plan.status !== "ACTIVE" || blocked.includes(organizerId)) throw notFound();
    const myRequest = await prisma.planRequest.findUnique({
      where: { planId_requesterId: { planId, requesterId: viewerId } },
      select: { status: true },
    });
    return { role: "viewer" as const, plan: publicPlan, myRequestStatus: myRequest?.status ?? null };
  },

  /** Swipe feed: upcoming active plans by others, minus ones already skipped/requested and blocked users. */
  async discover(viewerId: string, query: DiscoverQuery) {
    const [blocked, skipped, requested] = await Promise.all([
      blockedUserIds(viewerId),
      prisma.planSkip.findMany({ where: { userId: viewerId }, select: { planId: true } }),
      prisma.planRequest.findMany({ where: { requesterId: viewerId }, select: { planId: true } }),
    ]);
    const seen = [...skipped, ...requested].map((row) => row.planId);

    const now = new Date();
    const from = query.from && query.from > now ? query.from : now;
    const where: Prisma.PlanWhereInput = {
      status: "ACTIVE",
      organizerId: { notIn: [viewerId, ...blocked] },
      ...(seen.length > 0 && { id: { notIn: seen } }),
      startsAt: { gte: from, ...(query.to && { lte: query.to }) },
      ...(query.categories.length > 0 && { category: { in: query.categories } }),
      ...(query.payment && { paymentSplit: query.payment }),
      ...(query.q && {
        OR: [
          { title: { contains: query.q, mode: "insensitive" as const } },
          { description: { contains: query.q, mode: "insensitive" as const } },
          { city: { contains: query.q, mode: "insensitive" as const } },
        ],
      }),
    };

    const hourFilter = query.hourFrom !== undefined && query.hourTo !== undefined;
    const plans = await prisma.plan.findMany({
      where,
      select: publicPlanSelect,
      orderBy: { startsAt: "asc" },
      // Time-of-day is filtered below in the viewer's timezone, so fetch extra when it's set.
      take: hourFilter ? 200 : query.limit,
    });

    if (!hourFilter) return plans;
    return plans
      .filter((plan) => {
        const hour = localHour(plan.startsAt, query.tz);
        return hour >= query.hourFrom! && hour < query.hourTo!;
      })
      .slice(0, query.limit);
  },

  /** Right swipe / heart: ask to join. */
  async requestToJoin(planId: string, requesterId: string, message?: string) {
    if (!isObjectId(planId)) throw notFound();
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: { organizerId: true, status: true, startsAt: true },
    });
    if (!plan || (await blockedUserIds(requesterId)).includes(plan.organizerId)) throw notFound();
    if (plan.organizerId === requesterId) throw new PlanError(400, "OWN_PLAN", "You can't join your own plan");
    if (plan.status !== "ACTIVE" || plan.startsAt < new Date()) {
      throw new PlanError(409, "PLAN_CLOSED", "This plan is no longer taking requests");
    }

    const existing = await prisma.planRequest.findUnique({
      where: { planId_requesterId: { planId, requesterId } },
      select: { id: true },
    });
    if (existing) throw new PlanError(409, "ALREADY_REQUESTED", "You've already asked to join this plan");

    return prisma.planRequest.create({
      data: { planId, requesterId, message: message || null },
      select: { id: true, status: true, createdAt: true },
    });
  },

  /** Left swipe: hide this plan from the viewer's feed. Idempotent. */
  async skip(planId: string, userId: string) {
    if (!isObjectId(planId)) throw notFound();
    const exists = await prisma.plan.findUnique({ where: { id: planId }, select: { id: true } });
    if (!exists) throw notFound();
    await prisma.planSkip.upsert({
      where: { userId_planId: { userId, planId } },
      create: { userId, planId },
      update: {},
    });
  },

  /** Counts a details view by someone other than the organizer. */
  async recordView(planId: string, viewerId: string) {
    if (!isObjectId(planId)) return;
    await prisma.plan.updateMany({
      where: { id: planId, organizerId: { not: viewerId } },
      data: { viewCount: { increment: 1 } },
    });
  },

  /** Organizer cancels their plan; pending requests are declined. */
  async cancel(planId: string, organizerId: string) {
    if (!isObjectId(planId)) throw notFound();
    const plan = await prisma.plan.findUnique({ where: { id: planId }, select: { organizerId: true, photos: true } });
    if (!plan || plan.organizerId !== organizerId) throw notFound();

    await prisma.$transaction([
      prisma.plan.update({ where: { id: planId }, data: { status: "CANCELLED" } }),
      prisma.planRequest.updateMany({ where: { planId, status: "PENDING" }, data: { status: "REJECTED" } }),
    ]);
    await destroyImages(plan.photos.map((photo) => photo.publicId), "plan");
  },

  /**
   * Organizer accepts a request: creates the Match (the chat), marks the plan MATCHED
   * and declines the other pending requests, since a plan is for one person.
   */
  async acceptRequest(requestId: string, organizerId: string) {
    if (!isObjectId(requestId)) throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");

    return prisma.$transaction(async (tx) => {
      const request = await tx.planRequest.findUnique({
        where: { id: requestId },
        select: { id: true, status: true, requesterId: true, plan: { select: { id: true, organizerId: true, status: true } } },
      });
      if (!request || request.plan.organizerId !== organizerId) {
        throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
      }
      if (request.status !== "PENDING") throw new PlanError(409, "REQUEST_CLOSED", "This request was already answered");
      if (request.plan.status !== "ACTIVE") throw new PlanError(409, "PLAN_CLOSED", "This plan already has a match");

      await tx.planRequest.update({ where: { id: request.id }, data: { status: "ACCEPTED" } });
      await tx.planRequest.updateMany({
        where: { planId: request.plan.id, status: "PENDING" },
        data: { status: "REJECTED" },
      });
      await tx.plan.update({ where: { id: request.plan.id }, data: { status: "MATCHED" } });
      return tx.match.create({
        data: {
          planId: request.plan.id,
          requestId: request.id,
          organizerId,
          participantId: request.requesterId,
        },
        select: { id: true, planId: true, participantId: true },
      });
    });
  },

  async declineRequest(requestId: string, organizerId: string) {
    if (!isObjectId(requestId)) throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    const request = await prisma.planRequest.findUnique({
      where: { id: requestId },
      select: { status: true, plan: { select: { organizerId: true } } },
    });
    if (!request || request.plan.organizerId !== organizerId) {
      throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    }
    if (request.status !== "PENDING") throw new PlanError(409, "REQUEST_CLOSED", "This request was already answered");
    await prisma.planRequest.update({ where: { id: requestId }, data: { status: "REJECTED" } });
  },
};
