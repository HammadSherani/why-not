import type { Prisma } from "@prisma/client";
import { ADMIN_ACTIONS, type AdminActionGroup, type AdminActionKey } from "@/lib/admin-actions";
import { prisma } from "@/lib/prisma";
import { containsText } from "@/server/text-match";
import type { AdminActionsQuery } from "@/server/validations/admin.schema";

const PAGE_SIZE = 20;
const HOUR = 60 * 60 * 1000;

export interface NewAdminAction {
  adminId: string;
  action: AdminActionKey;
  /** What it was done to, as shown in the log (a name or a title). Kept even if the record goes away. */
  target: string;
  targetId?: string;
  /** Page of the target in the admin panel. */
  href?: string;
  /** The reason the admin gave, if any. */
  note?: string | null;
}

const actionsOf = (group: AdminActionGroup) =>
  (Object.keys(ADMIN_ACTIONS) as AdminActionKey[]).filter((key) => ADMIN_ACTIONS[key].group === group);

/** Who did what in the admin panel, to whom, when and why. Entries are never edited or deleted. */
export const adminLogService = {
  /** Runs after the action succeeded; a failed log entry is reported but never undoes the action. */
  async record(entry: NewAdminAction) {
    try {
      await prisma.adminAction.create({ data: { ...entry, note: entry.note || null } });
    } catch (error) {
      console.error("Could not write the admin action log", { action: entry.action, error });
    }
  },

  /** Like `record`, at most once an hour per target: for views, which refresh often. */
  async recordView(entry: NewAdminAction) {
    const recent = await prisma.adminAction.findFirst({
      where: {
        adminId: entry.adminId,
        action: entry.action,
        targetId: entry.targetId,
        createdAt: { gt: new Date(Date.now() - HOUR) },
      },
      select: { id: true },
    });
    if (!recent) await adminLogService.record(entry);
  },

  /** A permanently deleted person's name must not live on in the log. */
  async forgetUser(userId: string) {
    await prisma.adminAction.updateMany({ where: { targetId: userId }, data: { target: "Deleted user", href: null } });
  },

  async list({ q, group, within, page }: AdminActionsQuery) {
    const base: Prisma.AdminActionWhereInput = {
      AND: [
        q ? { OR: [{ target: containsText(q) }, { note: containsText(q) }] } : {},
        within === "ANY" ? {} : { createdAt: { gte: new Date(Date.now() - Number(within) * 24 * HOUR) } },
      ],
    };
    const inGroup = (key: AdminActionsQuery["group"]): Prisma.AdminActionWhereInput =>
      key === "ALL" ? base : { AND: [base, { action: { in: actionsOf(key) } }] };
    const groups = ["ALL", "USERS", "PLANS", "SAFETY", "CONTENT"] as const;

    const [rows, ...totals] = await Promise.all([
      prisma.adminAction.findMany({
        where: inGroup(group),
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      ...groups.map((key) => prisma.adminAction.count({ where: inGroup(key) })),
    ]);
    const admins = await prisma.user.findMany({
      where: { id: { in: [...new Set(rows.map((row) => row.adminId))] } },
      select: { id: true, firstName: true, lastName: true },
    });
    const nameOf = new Map(admins.map((admin) => [admin.id, `${admin.firstName} ${admin.lastName}`.trim()]));
    const counts = Object.fromEntries(groups.map((key, index) => [key, totals[index]])) as Record<
      (typeof groups)[number],
      number
    >;

    return {
      items: rows.map(({ adminId, ...row }) => ({ ...row, admin: nameOf.get(adminId) ?? "Admin" })),
      total: counts[group],
      page,
      pageSize: PAGE_SIZE,
      counts,
    };
  },
};
