import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { notifyPlansClosed, waitingRequests } from "@/server/services/plan-closing";
import { notificationService } from "@/server/services/notification.service";
import { destroyImages, isOwnImage } from "@/server/cloudinary";
import { ageFrom } from "@/server/age";
import { isObjectId } from "@/server/errors";
import { blockState, blockedUserIds } from "@/server/services/safety.service";
import type { CreatePlanInput, DiscoverQuery, TodayPlansQuery } from "@/server/validations/plan.schema";
import { containsText } from "@/server/text-match";
import { hit, rateRules } from "@/server/rate-limit";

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
const planCardSelect = {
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
} satisfies Prisma.PlanSelect;

export const publicPlanSelect = {
  ...planCardSelect,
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


/** Where a request the user sent stands, as the Requested page shows it. */
export type RequestedState = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "CLOSED";
/** The Requested page shows this many of the newest requests. */
const REQUESTED_LIMIT = 100;

/** Local hour of a UTC date for a client whose Date#getTimezoneOffset() is `tz` minutes. */
const localHour = (date: Date, tz: number) => new Date(date.getTime() - tz * 60_000).getUTCHours();

/** The home page shows at most this many of today's plans. */
const TODAY_LIMIT = 12;

export const planService = {
  /**
   * Home page "Featured Plans": open plans starting later today (the viewer's day), soonest first.
   * Public, so only card fields go out: no venue, no organizer id or avatar. A signed-in viewer
   * doesn't see their own plans or people blocked either way.
   */
  async today(query: TodayPlansQuery, viewerId: string | null) {
    const now = new Date();
    if (query.to <= now) return [];
    const [blocked, categories] = await Promise.all([
      viewerId ? blockedUserIds(viewerId) : Promise.resolve([]),
      taxonomyService.list("category"),
    ]);
    const active = categories.filter((category) => category.active);
    if (active.length === 0) return [];
    const hidden = viewerId ? [viewerId, ...blocked] : [];

    const rows = await prisma.plan.findMany({
      where: {
        status: "ACTIVE",
        category: { in: active.map((category) => category.key) },
        startsAt: { gte: query.from > now ? query.from : now, lt: query.to },
        ...(hidden.length > 0 && { organizerId: { notIn: hidden } }),
      },
      select: {
        id: true,
        category: true,
        title: true,
        startsAt: true,
        city: true,
        organizerAge: true,
        paymentSplit: true,
        photos: true,
        organizerId: true,
      },
      orderBy: { startsAt: "asc" },
      // Extra rows in case some organizers are gone or suspended.
      take: TODAY_LIMIT * 2,
    });

    const organizers = await prisma.user.findMany({
      where: {
        id: { in: [...new Set(rows.map((row) => row.organizerId))] },
        // Not deleted and not suspended. MongoDB leaves unset fields out, so "missing" counts as null.
        AND: [
          { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
          { OR: [{ suspendedAt: null }, { suspendedAt: { isSet: false } }] },
        ],
      },
      select: { id: true, firstName: true },
    });
    const nameOf = new Map(organizers.map((organizer) => [organizer.id, organizer.firstName]));
    const categoryOf = new Map(active.map((category) => [category.key, category]));

    return rows
      .flatMap(({ organizerId, photos, category, ...plan }) => {
        const hostName = nameOf.get(organizerId);
        const found = categoryOf.get(category);
        if (!hostName || !found) return [];
        return [
          {
            ...plan,
            photo: photos[0]?.url ?? null,
            category: { key: found.key, name: found.name, icon: found.icon },
            hostName,
          },
        ];
      })
      .slice(0, TODAY_LIMIT);
  },

  async create(organizerId: string, input: CreatePlanInput) {
    if (!(await taxonomyService.isActiveCategory(input.category))) {
      throw new PlanError(400, "INVALID_CATEGORY", "Please pick a category");
    }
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

    // Requests from people blocked either way are hidden, so they aren't counted either.
    const blocked = await blockedUserIds(organizerId);
    const plans = await prisma.plan.findMany({
      where,
      select: {
        ...privatePlanSelect,
        viewCount: true,
        _count: { select: { requests: { where: { status: "PENDING", requesterId: { notIn: blocked } } } } },
      },
      orderBy: { startsAt: tab === "active" ? "asc" : "desc" },
      take: 100,
    });
    return plans.map(({ _count, viewCount, ...plan }) => ({ ...plan, views: viewCount, pendingRequests: _count.requests }));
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
      // Requests from people blocked either way are left out (and can't be accepted).
      const blocked = await blockedUserIds(organizerId);
      const [requests, counts] = await Promise.all([
        prisma.planRequest
          .findMany({
            where: { planId, status: "PENDING", requesterId: { notIn: blocked } },
            select: { id: true, message: true, createdAt: true, requester: { select: requesterSelect } },
            orderBy: { createdAt: "asc" },
          })
          // The organizer sees the requester's age, never their full birth date.
          .then((rows) =>
            rows.map(({ requester: { birthDate, ...requester }, ...row }) => ({
              ...row,
              requester: { ...requester, age: ageFrom(birthDate) },
            }))
          ),
        prisma.planRequest.groupBy({
          by: ["status"],
          where: { planId, requesterId: { notIn: blocked } },
          _count: { _all: true },
        }),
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

    const [blocks, match] = await Promise.all([
      blockState(viewerId, organizerId),
      prisma.match.findFirst({ where: { planId, participantId: viewerId }, select: { id: true } }),
    ]);
    if (match) {
      // A plan you already joined stays visible after a block, with the block shown on it. If the
      // organizer blocked you, where to meet is hidden.
      const block = blocks.blockedByMe ? ("byMe" as const) : blocks.blockedMe ? ("byThem" as const) : null;
      const plan = blocks.blockedMe ? publicPlan : { ...publicPlan, venueName, venueAddress };
      return { role: "participant" as const, plan, matchId: match.id, block };
    }
    const organizerName = publicPlan.organizer?.firstName ?? "this person";
    if (blocks.blockedByMe) {
      throw new PlanError(403, "BLOCKED_BY_YOU", `You blocked ${organizerName}. Unblock them to see their plans.`);
    }
    if (blocks.blockedMe) {
      throw new PlanError(403, "BLOCKED_YOU", `${organizerName} has blocked you, so you can't see their plans.`);
    }

    if (plan.status !== "ACTIVE" || !(await taxonomyService.isActiveCategory(plan.category))) {
      throw notFound();
    }
    const myRequest = await prisma.planRequest.findUnique({
      where: { planId_requesterId: { planId, requesterId: viewerId } },
      select: { status: true },
    });
    return { role: "viewer" as const, plan: publicPlan, myRequestStatus: myRequest?.status ?? null };
  },

  /**
   * Swipe feed: upcoming active plans by others, minus blocked users and plans already requested.
   * Skipped plans are left out while there is anything new; once everything has been swiped,
   * the skipped ones come round again, so the feed loops instead of running dry.
   */
  async discover(viewerId: string, query: DiscoverQuery) {
    const [blocked, skipped, requested, activeKeys, viewer] = await Promise.all([
      blockedUserIds(viewerId),
      prisma.planSkip.findMany({ where: { userId: viewerId }, select: { planId: true } }),
      prisma.planRequest.findMany({ where: { requesterId: viewerId }, select: { planId: true } }),
      taxonomyService.activeCategoryKeys(),
      prisma.user.findUnique({ where: { id: viewerId }, select: { interests: true } }),
    ]);
    const preferred = new Set(await taxonomyService.categoriesForInterests(viewer?.interests ?? []));
    if (activeKeys.length === 0) return [];
    const activeSet = new Set(activeKeys);
    const categories =
      query.categories.length > 0 ? query.categories.filter((key) => activeSet.has(key)) : activeKeys;
    if (categories.length === 0) return [];

    const requestedIds = requested.map((row) => row.planId);
    const skippedIds = skipped.map((row) => row.planId);

    const now = new Date();
    const from = query.from && query.from > now ? query.from : now;
    const hourFilter = query.hourFrom !== undefined && query.hourTo !== undefined;

    const findIn = async (categoryKeys: string[], excludeIds: string[]) => {
      const where: Prisma.PlanWhereInput = {
        status: "ACTIVE",
        organizerId: { notIn: [viewerId, ...blocked] },
        category: { in: categoryKeys },
        ...(excludeIds.length > 0 && { id: { notIn: excludeIds } }),
        startsAt: { gte: from, ...(query.to && { lte: query.to }) },
        ...(query.payment && { paymentSplit: query.payment }),
        ...(query.q && {
          OR: [
            { title: containsText(query.q) },
            { description: containsText(query.q) },
            { city: containsText(query.q) },
          ],
        }),
      };

      const rows = await prisma.plan.findMany({
        where,
        select: { ...planCardSelect, organizerId: true },
        orderBy: { startsAt: "asc" },
        // Time-of-day is filtered below in the viewer's timezone, so fetch extra when it's set.
        take: hourFilter ? 200 : query.limit,
      });

      // Looked up by id, not included: one plan whose organizer is gone would make the whole feed fail.
      const organizers = await prisma.user.findMany({
        where: { id: { in: [...new Set(rows.map((row) => row.organizerId))] } },
        select: organizerSelect,
      });
      const organizerOf = new Map(organizers.map((organizer) => [organizer.id, organizer]));
      const plans = rows.flatMap(({ organizerId, ...plan }) => {
        const organizer = organizerOf.get(organizerId);
        return organizer ? [{ ...plan, organizer }] : [];
      });

      if (!hourFilter) return plans;
      return plans
        .filter((plan) => {
          const hour = localHour(plan.startsAt, query.tz);
          const from = query.hourFrom!;
          const to = query.hourTo!;
          // A range like 21 -> 5 ("Night") wraps past midnight.
          return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
        })
        .slice(0, query.limit);
    };

    // Plans that fit the viewer's interests come first (soonest first), then everything else.
    const liked = categories.filter((key) => preferred.has(key));
    const others = categories.filter((key) => !preferred.has(key));
    const find = async (excludeIds: string[]) => {
      if (liked.length === 0 || others.length === 0) return findIn(categories, excludeIds);
      const first = await findIn(liked, excludeIds);
      if (first.length >= query.limit) return first;
      const rest = await findIn(others, excludeIds);
      return [...first, ...rest].slice(0, query.limit);
    };

    const fresh = await find([...requestedIds, ...skippedIds]);
    if (fresh.length > 0 || skippedIds.length === 0) return fresh;
    // Nothing new left: start the next round with the plans skipped before.
    return find(requestedIds);
  },

  /** Right swipe / heart: ask to join. */
  async requestToJoin(planId: string, requesterId: string, message?: string) {
    if (!isObjectId(planId)) throw notFound();
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: { organizerId: true, category: true, status: true, startsAt: true, title: true },
    });
    if (!plan || (await blockedUserIds(requesterId)).includes(plan.organizerId)) throw notFound();
    if (plan.organizerId === requesterId) throw new PlanError(400, "OWN_PLAN", "You can't join your own plan");
    if (plan.status !== "ACTIVE" || plan.startsAt < new Date() || !(await taxonomyService.isActiveCategory(plan.category))) {
      throw new PlanError(409, "PLAN_CLOSED", "This plan is no longer taking requests");
    }

    const existing = await prisma.planRequest.findUnique({
      where: { planId_requesterId: { planId, requesterId } },
      select: { id: true },
    });
    const alreadyRequested = () => new PlanError(409, "ALREADY_REQUESTED", "You've already asked to join this plan");
    if (existing) throw alreadyRequested();

    try {
      const request = await prisma.planRequest.create({
        data: { planId, requesterId, message: message || null },
        select: { id: true, status: true, createdAt: true, requester: { select: { firstName: true } } },
      });
      // Asking again after a withdraw doesn't ping the host a second time; the request still shows on the plan.
      const { allowed: notify } = await hit(rateRules.requestNotify, `${requesterId}:${planId}`).catch(() => ({ allowed: true }));
      if (notify) await notificationService.createSafely({
        userId: plan.organizerId,
        type: "REQUEST_RECEIVED",
        title: "New join request",
        body: `${request.requester.firstName} wants to join "${plan.title}"`,
        link: `/plan/my-plan/${planId}`,
      });
      return { id: request.id, status: request.status, createdAt: request.createdAt };
    } catch (error) {
      // A double tap sent two requests at once: the unique index let only one through.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw alreadyRequested();
      throw error;
    }
  },

  /**
   * Plans the user asked to join (right swipes), newest first, with where each request stands.
   * Plans are loaded in a batch rather than through the relation, so a purged plan can't break the list.
   */
  async listRequested(requesterId: string) {
    const requests = await prisma.planRequest.findMany({
      where: { requesterId },
      select: { id: true, planId: true, status: true, createdAt: true, match: { select: { id: true } } },
      orderBy: { createdAt: "desc" },
      take: REQUESTED_LIMIT,
    });
    const [plans, blocked] = await Promise.all([
      prisma.plan.findMany({ where: { id: { in: requests.map((r) => r.planId) } }, select: { ...publicPlanSelect, organizerId: true } }),
      blockedUserIds(requesterId),
    ]);
    const planById = new Map(plans.map((plan) => [plan.id, plan]));
    const now = new Date();

    return requests.flatMap(({ planId, match, ...request }) => {
      const found = planById.get(planId);
      // Gone, or by someone blocked either way: leave it out, as everywhere else.
      if (!found) return [];
      const { organizerId, ...plan } = found;
      if (blocked.includes(organizerId)) return [];
      const closed = plan.status !== "ACTIVE" || plan.startsAt < now;
      // A cancelled plan declines its waiting requests; that reads as "closed", not as a no from the organizer.
      const state: RequestedState =
        request.status === "ACCEPTED"
          ? "ACCEPTED"
          : request.status === "CANCELLED"
            ? "WITHDRAWN"
            : plan.status === "CANCELLED" || (request.status === "PENDING" && closed)
              ? "CLOSED"
              : request.status === "REJECTED"
                  ? "DECLINED"
                : "PENDING";
      return [{ id: request.id, state, requestedAt: request.createdAt, matchId: match?.id ?? null, plan }];
    });
  },

  /**
   * Requests other people sent to the user's own plans, newest first, with where each stands.
   * Plans and requesters are loaded in a batch, so a purged row can't break the list.
   */
  async listReceived(organizerId: string) {
    const myPlans = await prisma.plan.findMany({
      where: { organizerId },
      select: { id: true, title: true, category: true, startsAt: true, city: true, photos: true, status: true },
    });
    if (myPlans.length === 0) return [];
    const requests = await prisma.planRequest.findMany({
      where: { planId: { in: myPlans.map((plan) => plan.id) } },
      select: { id: true, planId: true, requesterId: true, status: true, message: true, createdAt: true, match: { select: { id: true } } },
      orderBy: { createdAt: "desc" },
      take: REQUESTED_LIMIT,
    });
    const [requesters, blocked] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: [...new Set(requests.map((r) => r.requesterId))] } },
        select: { ...requesterSelect, deletedAt: true, suspendedAt: true },
      }),
      blockedUserIds(organizerId),
    ]);
    const planById = new Map(myPlans.map((plan) => [plan.id, plan]));
    const userById = new Map(requesters.map((user) => [user.id, user]));
    const now = new Date();

    return requests.flatMap(({ planId, requesterId, match, ...request }) => {
      const found = planById.get(planId);
      const user = userById.get(requesterId);
      if (!found || !user || blocked.includes(requesterId)) return [];
      const { photos, ...rest } = found;
      const plan = { ...rest, photos: photos.slice(0, 1) };
      const gone = Boolean(user.deletedAt || user.suspendedAt);
      const closed = plan.status !== "ACTIVE" || plan.startsAt < now;
      const state: RequestedState =
        request.status === "ACCEPTED"
          ? "ACCEPTED"
          : request.status === "CANCELLED"
            ? "WITHDRAWN"
            : request.status === "PENDING" && (closed || gone)
              ? "CLOSED"
              : request.status === "REJECTED"
                ? plan.status === "CANCELLED" ? "CLOSED" : "DECLINED"
                : "PENDING";
      return [
        {
          id: request.id,
          state,
          requestedAt: request.createdAt,
          message: request.message,
          matchId: match?.id ?? null,
          plan,
          requester: user.deletedAt
            ? { id: user.id, firstName: "Deleted user", lastName: "", age: null, location: null, avatar: null, verificationStatus: "NONE" as const }
            : {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                age: ageFrom(user.birthDate),
                location: user.location,
                avatar: user.avatar,
                verificationStatus: user.verificationStatus,
              },
        },
      ];
    });
  },

  /**
   * Takes back a request that the organizer hasn't answered yet. The request is removed, so the plan
   * comes back to Discover and the user may ask again later.
   */
  async withdrawRequest(planId: string, requesterId: string) {
    if (!isObjectId(planId)) throw notFound();
    const { count } = await prisma.planRequest.deleteMany({ where: { planId, requesterId, status: "PENDING" } });
    if (count > 0) return;
    const request = await prisma.planRequest.findUnique({
      where: { planId_requesterId: { planId, requesterId } },
      select: { status: true },
    });
    if (!request) throw new PlanError(404, "REQUEST_NOT_FOUND", "You haven't asked to join this plan");
    throw new PlanError(
      409,
      "REQUEST_ANSWERED",
      request.status === "ACCEPTED" ? "This request was already accepted. Open the chat instead." : "This request was already answered"
    );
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

  /** Undo a left swipe: the plan comes back into the viewer's feed. */
  async unskip(planId: string, userId: string) {
    if (!isObjectId(planId)) throw notFound();
    await prisma.planSkip.deleteMany({ where: { userId, planId } });
  },

  /** Counts a person (not the organizer) seeing the plan: its Discover card or its details. Once each. */
  async recordView(planId: string, viewerId: string) {
    if (!isObjectId(planId)) return;
    const plan = await prisma.plan.findUnique({ where: { id: planId }, select: { organizerId: true } });
    if (!plan || plan.organizerId === viewerId) return;
    // Someone blocked either way can't see the plan, so they don't count as a view.
    if ((await blockedUserIds(viewerId)).includes(plan.organizerId)) return;
    // Once per viewer. The unique index catches two requests at the same moment.
    if (await prisma.planView.findUnique({ where: { planId_userId: { planId, userId: viewerId } }, select: { id: true } })) return;
    try {
      await prisma.planView.create({ data: { planId, userId: viewerId } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return;
      throw error;
    }
    await prisma.plan.update({ where: { id: planId }, data: { viewCount: { increment: 1 } } });
  },

  /** Organizer cancels their plan; pending requests are declined. */
  async cancel(planId: string, organizerId: string) {
    if (!isObjectId(planId)) throw notFound();
    // Cancelling while a request is being accepted makes MongoDB abort one transaction with a
    // write conflict. Retrying re-reads the plan, so a match made meanwhile is told about the cancel.
    let closed;
    for (let attempt = 1; ; attempt++) {
      try {
        closed = await cancelOnce(planId, organizerId);
        break;
      } catch (error) {
        const conflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
        if (!conflict) throw error;
        if (attempt === 5) throw new PlanError(409, "TRY_AGAIN", "Something changed while cancelling. Please try again.");
        await new Promise((resolve) => setTimeout(resolve, attempt * (20 + Math.random() * 60)));
      }
    }
    if (!closed) return;
    const { plan, waiting, matches } = closed;
    await notifyPlansClosed(waiting);
    await Promise.all(
      matches.map((match) =>
        notificationService.createSafely({
          userId: match.participantId,
          type: "REQUEST_DECLINED",
          title: "Plan cancelled",
          body: `"${plan.title}" was cancelled by the host. You can still chat about a new one.`,
          link: `/chat?match=${match.id}`,
        })
      )
    );
    await destroyImages(plan.photos.map((photo) => photo.publicId), "plan");
  },

  /**
   * Organizer accepts a request: creates the Match (the chat), marks the plan MATCHED
   * and declines the other pending requests, since a plan is for one person.
   */
  async acceptRequest(requestId: string, organizerId: string) {
    if (!isObjectId(requestId)) throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");

    // Accepting two requests at once makes MongoDB abort one transaction with a write conflict.
    // Retrying re-reads the plan, which is MATCHED by then, so the other call gets a clear 409.
    for (let attempt = 1; ; attempt++) {
      try {
        const { match, title, organizerName, declinedIds } = await acceptOnce(requestId, organizerId);
        await Promise.all([
          notificationService.createSafely({
            userId: match.participantId,
            type: "REQUEST_ACCEPTED",
            title: "It's a match!",
            body: `${organizerName} accepted you for "${title}". Say hi!`,
            link: `/chat?match=${match.id}`,
          }),
          ...declinedIds.map((userId) =>
            notificationService.createSafely({
              userId,
              type: "REQUEST_DECLINED",
              title: "Plan is taken",
              body: `"${title}" found its match. Keep swiping — there are more plans waiting.`,
              link: "/discover",
            })
          ),
        ]);
        return match;
      } catch (error) {
        const conflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
        if (!conflict) throw error;
        if (attempt === 5) throw new PlanError(409, "TRY_AGAIN", "Something changed while accepting. Please try again.");
        // A random pause, so two calls that collided don't collide again in step.
        await new Promise((resolve) => setTimeout(resolve, attempt * (20 + Math.random() * 60)));
      }
    }
  },

  async declineRequest(requestId: string, organizerId: string) {
    if (!isObjectId(requestId)) throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    const request = await prisma.planRequest.findUnique({
      where: { id: requestId },
      select: { status: true, requesterId: true, plan: { select: { organizerId: true, title: true } } },
    });
    if (!request || request.plan.organizerId !== organizerId) {
      throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    }
    if (request.status !== "PENDING") throw new PlanError(409, "REQUEST_CLOSED", "This request was already answered");
    await prisma.planRequest.update({ where: { id: requestId }, data: { status: "REJECTED" } });
    await notificationService.createSafely({
      userId: request.requesterId,
      type: "REQUEST_DECLINED",
      title: "Request declined",
      body: `Your request to join "${request.plan.title}" wasn't accepted this time.`,
      link: "/discover",
    });
  },
};

/**
 * One attempt at cancelling a plan: marks it CANCELLED and declines its pending requests.
 * Returns null when it was already cancelled, else what the caller needs to notify people.
 */
function cancelOnce(planId: string, organizerId: string) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.plan.findUnique({
      where: { id: planId },
      select: { organizerId: true, photos: true, status: true, title: true },
    });
    if (!plan || plan.organizerId !== organizerId) throw notFound();
    if (plan.status === "CANCELLED") return null;
    // Read inside the transaction, so a request accepted at the same moment is either
    // in this snapshot or makes the transaction retry.
    const [waiting, matches] = await Promise.all([
      waitingRequests([planId], tx),
      plan.status === "MATCHED" ? tx.match.findMany({ where: { planId }, select: { id: true, participantId: true } }) : [],
    ]);
    await tx.plan.update({ where: { id: planId }, data: { status: "CANCELLED" } });
    await tx.planRequest.updateMany({ where: { planId, status: "PENDING" }, data: { status: "REJECTED" } });
    return { plan, waiting, matches };
  });
}

/** One attempt at accepting a request: creates the Match, marks the plan MATCHED, declines the rest. */
function acceptOnce(requestId: string, organizerId: string) {
  return prisma.$transaction(async (tx) => {
    const request = await tx.planRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        status: true,
        requesterId: true,
        plan: { select: { id: true, organizerId: true, status: true, title: true, organizer: { select: { firstName: true } } } },
      },
    });
    if (!request || request.plan.organizerId !== organizerId) {
      throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    }
    if (request.status !== "PENDING") throw new PlanError(409, "REQUEST_CLOSED", "This request was already answered");
    if (request.plan.status !== "ACTIVE") throw new PlanError(409, "PLAN_CLOSED", "This plan already has a match");

    // A blocked, deleted or suspended person can't be matched with.
    const [blocks, requester] = await Promise.all([
      blockState(organizerId, request.requesterId),
      tx.user.findUnique({ where: { id: request.requesterId }, select: { deletedAt: true, suspendedAt: true } }),
    ]);
    if (blocks.blockedByMe || blocks.blockedMe) {
      throw new PlanError(404, "REQUEST_NOT_FOUND", "This request could not be found");
    }
    if (!requester || requester.deletedAt || requester.suspendedAt) {
      throw new PlanError(409, "USER_UNAVAILABLE", "This account is no longer available");
    }

    await tx.planRequest.update({ where: { id: request.id }, data: { status: "ACCEPTED" } });
    const others = await tx.planRequest.findMany({
      where: { planId: request.plan.id, status: "PENDING" },
      select: { requesterId: true },
    });
    await tx.planRequest.updateMany({
      where: { planId: request.plan.id, status: "PENDING" },
      data: { status: "REJECTED" },
    });
    await tx.plan.update({ where: { id: request.plan.id }, data: { status: "MATCHED" } });
    const match = await tx.match.create({
      data: {
        planId: request.plan.id,
        requestId: request.id,
        organizerId,
        participantId: request.requesterId,
      },
      select: { id: true, planId: true, participantId: true },
    });
    return {
      match,
      title: request.plan.title,
      organizerName: request.plan.organizer.firstName,
      declinedIds: others.map((other) => other.requesterId),
    };
  });
}
