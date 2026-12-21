import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { REPORT_STATUS } from "@/lib/reports";
import { notDeleted } from "@/server/services/user.service";
import type { ActivityQuery, AdminPlansQuery } from "@/server/validations/admin.schema";
import { containsText } from "@/server/text-match";

const DAY = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 20;
/** Most users or plans one search term can match when looking them up by name or title. */
const SEARCH_MATCHES = 500;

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

type EventType = Exclude<ActivityQuery["type"], "ALL">;
const EVENT_TYPES: EventType[] = ["PLAN", "USER", "REQUEST", "MATCH", "REPORT"];

export interface ActivityItem {
  id: string;
  type: EventType;
  actor: { id: string; name: string; avatarUrl: string | null; href: string | null };
  action: string;
  detail: string;
  status: { label: string; tone: ActivityTone };
  at: Date;
  href: string;
}

/** The user's admin page; null for accounts that don't have one (deleted, or the admin). */
export const adminUserHref = (user: { id: string; role: string; deletedAt: Date | null }) =>
  user.role === "USER" && !user.deletedAt ? `/admin/users/${user.id}` : null;

const actorSelect = { id: true, firstName: true, lastName: true, avatar: true, role: true, deletedAt: true } as const;
type ActorRow = {
  id: string;
  firstName: string;
  lastName: string;
  avatar: { url: string } | null;
  role: string;
  deletedAt: Date | null;
};
const actor = (user: ActorRow) => ({
  id: user.id,
  name: `${user.firstName} ${user.lastName}`.trim(),
  avatarUrl: user.avatar?.url ?? null,
  href: adminUserHref(user),
});

// Relations are resolved by id rather than with Prisma includes: a required relation whose
// row was removed (e.g. a plan whose organizer was hard-deleted) makes the whole query throw.
const missingActor = (id: string) => ({ id, name: "Deleted user", avatarUrl: null, href: null });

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

/** Users whose name, email or username contains `q`. */
export async function findUserIds(q: string) {
  const contains = containsText(q);
  const rows = await prisma.user.findMany({
    where: { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }, { username: contains }] },
    select: { id: true },
    take: SEARCH_MATCHES,
  });
  return rows.map((row) => row.id);
}

const reasonLabel = (reason: string) => reason.charAt(0) + reason.slice(1).toLowerCase().replace(/_/g, " ");

/** Loads the given events (ids per type) with everything the activity rows show, newest first. */
async function loadEvents(idsOf: (type: EventType) => string[]): Promise<ActivityItem[]> {
  const [plans, users, requests, matches, reports] = await Promise.all([
    prisma.plan.findMany({
      where: { id: { in: idsOf("PLAN") } },
      select: { id: true, title: true, status: true, startsAt: true, createdAt: true, organizerId: true },
    }),
    prisma.user.findMany({
      where: { id: { in: idsOf("USER") } },
      select: { ...actorSelect, createdAt: true, location: true, profileCompleted: true },
    }),
    prisma.planRequest.findMany({
      where: { id: { in: idsOf("REQUEST") } },
      select: { id: true, status: true, createdAt: true, requesterId: true, planId: true },
    }),
    prisma.match.findMany({
      where: { id: { in: idsOf("MATCH") } },
      select: { id: true, createdAt: true, organizerId: true, participantId: true, planId: true },
    }),
    prisma.report.findMany({
      where: { id: { in: idsOf("REPORT") } },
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
      href: `/admin/plans/${plan.id}`,
    })),
    ...users.map((user) => ({
      id: `user-${user.id}`,
      type: "USER" as const,
      actor: actor(user),
      action: "joined WhyNot",
      detail: user.location ? `From ${user.location}` : user.profileCompleted ? "Profile completed" : "Profile not finished yet",
      status: user.deletedAt ? { label: "Deleted", tone: "gray" as const } : { label: "New user", tone: "purple" as const },
      at: user.createdAt,
      href: adminUserHref(user) ?? "/admin/trash",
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
            : request.status === "REJECTED"
              ? { label: "Declined", tone: "red" as const }
              : { label: "Withdrawn", tone: "gray" as const },
      at: request.createdAt,
      href: `/admin/plans/${request.planId}`,
    })),
    ...matches.map((match) => ({
      id: `match-${match.id}`,
      type: "MATCH" as const,
      actor: actorOf(match.organizerId),
      action: `matched with ${actorOf(match.participantId).name.split(" ")[0]}`,
      detail: planTitle(match.planId),
      status: { label: "Matched", tone: "coral" as const },
      at: match.createdAt,
      href: `/admin/plans/${match.planId}`,
    })),
    ...reports.map((report) => ({
      id: `report-${report.id}`,
      type: "REPORT" as const,
      actor: actorOf(report.reporterId),
      action: `reported ${actorOf(report.reportedUserId).name}`,
      detail: reasonLabel(report.reason),
      status: report.status === "OPEN" ? { label: "Open report", tone: "red" as const } : REPORT_STATUS[report.status],
      at: report.createdAt,
      href: `/admin/reports/${report.id}`,
    })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime());
}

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

  /** Newest events for the dashboard. */
  async activity(limit: number): Promise<ActivityItem[]> {
    return (await adminDashboardService.events({ type: "ALL", within: "ANY", page: 1 }, limit)).items;
  },

  /**
   * Audit log: plans, sign-ups, join requests, matches and reports as one list, newest first.
   * Each source first returns only ids and dates, enough to work out which events belong on the
   * page; then just those rows are loaded in full.
   */
  async events({ q, type, within, page }: ActivityQuery, pageSize = PAGE_SIZE) {
    const since = within === "ANY" ? {} : { createdAt: { gte: new Date(Date.now() - Number(within) * DAY) } };
    const contains = containsText(q ?? "");
    const [userIds, planIds] = q
      ? await Promise.all([
          findUserIds(q),
          prisma.plan
            .findMany({ where: { title: contains }, select: { id: true }, take: SEARCH_MATCHES })
            .then((rows) => rows.map((row) => row.id)),
        ])
      : [[], []];
    const byUser = { in: userIds };
    const byPlan = { in: planIds };

    const planWhere: Prisma.PlanWhereInput = { ...since, ...(q && { OR: [{ title: contains }, { organizerId: byUser }] }) };
    // The admin account and purged accounts are not members who signed up.
    const userWhere: Prisma.UserWhereInput = {
      AND: [
        since,
        { role: "USER" },
        { OR: [{ purgedAt: null }, { purgedAt: { isSet: false } }] },
        q ? { OR: [{ id: byUser }, { location: contains }] } : {},
      ],
    };
    const requestWhere: Prisma.PlanRequestWhereInput = { ...since, ...(q && { OR: [{ requesterId: byUser }, { planId: byPlan }] }) };
    const matchWhere: Prisma.MatchWhereInput = {
      ...since,
      ...(q && { OR: [{ organizerId: byUser }, { participantId: byUser }, { planId: byPlan }] }),
    };
    const reportWhere: Prisma.ReportWhereInput = { ...since, ...(q && { OR: [{ reporterId: byUser }, { reportedUserId: byUser }] }) };

    const refs = { select: { id: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: page * pageSize } as const;
    const wanted = (event: EventType) => type === "ALL" || type === event;
    const [counts, sources] = await Promise.all([
      Promise.all([
        prisma.plan.count({ where: planWhere }),
        prisma.user.count({ where: userWhere }),
        prisma.planRequest.count({ where: requestWhere }),
        prisma.match.count({ where: matchWhere }),
        prisma.report.count({ where: reportWhere }),
      ]),
      Promise.all([
        wanted("PLAN") ? prisma.plan.findMany({ where: planWhere, ...refs }) : [],
        wanted("USER") ? prisma.user.findMany({ where: userWhere, ...refs }) : [],
        wanted("REQUEST") ? prisma.planRequest.findMany({ where: requestWhere, ...refs }) : [],
        wanted("MATCH") ? prisma.match.findMany({ where: matchWhere, ...refs }) : [],
        wanted("REPORT") ? prisma.report.findMany({ where: reportWhere, ...refs }) : [],
      ]),
    ]);

    const onPage = sources
      .flatMap((rows, index) => rows.map((row) => ({ ...row, type: EVENT_TYPES[index] })))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice((page - 1) * pageSize, page * pageSize);
    const idsOf = (event: EventType) => onPage.filter((ref) => ref.type === event).map((ref) => ref.id);

    const total = counts.reduce((sum, count) => sum + count, 0);
    const byType = Object.fromEntries(EVENT_TYPES.map((event, index) => [event, counts[index]])) as Record<EventType, number>;
    return {
      items: await loadEvents(idsOf),
      total: type === "ALL" ? total : byType[type],
      page,
      pageSize,
      counts: { ALL: total, ...byType },
    };
  },

  /** Plans for the admin list: search by title, city or host; counts per state feed the tabs. */
  async plans({ status, q, category, sort, page }: AdminPlansQuery) {
    const now = new Date();
    const byStatus: Record<AdminPlansQuery["status"], Prisma.PlanWhereInput> = {
      ALL: {},
      LIVE: { status: "ACTIVE", startsAt: { gte: now } },
      MATCHED: { status: "MATCHED" },
      ENDED: { OR: [{ status: "COMPLETED" }, { status: "ACTIVE", startsAt: { lt: now } }] },
      CANCELLED: { status: "CANCELLED" },
    };
    const orderBy: Record<AdminPlansQuery["sort"], Prisma.PlanOrderByWithRelationInput> = {
      NEWEST: { createdAt: "desc" },
      OLDEST: { createdAt: "asc" },
      DATE_ASC: { startsAt: "asc" },
      DATE_DESC: { startsAt: "desc" },
    };
    const contains = containsText(q ?? "");
    const search: Prisma.PlanWhereInput = q
      ? { OR: [{ title: contains }, { city: contains }, { organizerId: { in: await findUserIds(q) } }] }
      : {};
    const base: Prisma.PlanWhereInput = { AND: [search, category === "ALL" ? {} : { category }] };
    const where: Prisma.PlanWhereInput = { AND: [base, byStatus[status]] };
    const states = Object.keys(byStatus) as AdminPlansQuery["status"][];

    const [plans, ...stateCounts] = await Promise.all([
      prisma.plan.findMany({
        where,
        orderBy: orderBy[sort],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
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
      }),
      ...states.map((state) => prisma.plan.count({ where: { AND: [base, byStatus[state]] } })),
    ]);
    const counts = Object.fromEntries(states.map((state, index) => [state, stateCounts[index]])) as Record<
      AdminPlansQuery["status"],
      number
    >;
    const actorOf = await loadActors(plans.map((plan) => plan.organizerId));
    return {
      plans: plans.map(({ organizerId, _count, status: planState, startsAt, ...plan }) => ({
        ...plan,
        startsAt,
        organizer: actorOf(organizerId),
        requests: _count.requests,
        state: planStatus(planState, startsAt),
      })),
      total: counts[status],
      page,
      pageSize: PAGE_SIZE,
      counts,
    };
  },
};
