import type { Prisma } from "@prisma/client";
import { HTTP_STATUS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { ServiceError, isObjectId } from "@/server/errors";
import type { TaxonomyCreateInput, TaxonomyUpdateInput } from "@/server/validations/taxonomy.schema";
import { equalsText } from "@/server/text-match";

/**
 * Admin-managed lists: plan categories and profile interests. Both have the same shape
 * (key, name, icon, active, sortOrder). Plans store a category's `key`, which never changes;
 * users store an interest's `name`, so renaming an interest renames it on every profile.
 */
export type TaxonomyKind = "category" | "interest";

const DEFAULTS: Record<TaxonomyKind, { key: string; name: string; icon: string }[]> = {
  category: [
    { key: "DINNER", name: "Dinner", icon: "Utensils" },
    { key: "COFFEE", name: "Coffee", icon: "Coffee" },
    { key: "HIKING", name: "Hiking", icon: "Mountain" },
    { key: "WINE", name: "Wine", icon: "Wine" },
    { key: "SPORTS", name: "Sports", icon: "Dumbbell" },
    { key: "MUSIC", name: "Music", icon: "Music2" },
    { key: "PARK", name: "Park", icon: "Trees" },
    { key: "TRAVEL", name: "Travel", icon: "Plane" },
    { key: "PICNIC", name: "Picnic", icon: "Sun" },
    { key: "NIGHTLIFE", name: "Nightlife", icon: "MoonStar" },
  ],
  interest: [
    { key: "MUSIC", name: "Music", icon: "Music2" },
    { key: "TRAVEL", name: "Travel", icon: "Plane" },
    { key: "SPORTS", name: "Sports", icon: "Trophy" },
    { key: "GYM", name: "Gym", icon: "Dumbbell" },
    { key: "GAMES", name: "Games", icon: "Gamepad2" },
    { key: "MOVIE", name: "Movie", icon: "Clapperboard" },
    { key: "FOOD", name: "Food", icon: "UtensilsCrossed" },
    { key: "TECHNOLOGY", name: "Technology", icon: "Cpu" },
    { key: "ART_DESIGN", name: "Art & Design", icon: "Palette" },
  ],
};

/**
 * Plan categories that fit each default interest, for ranking the Discover feed.
 * Interests and categories are separate admin lists, so besides this map an interest
 * also fits any category with the same key or name (e.g. a new "Bike" interest and "Bike" category).
 */
const INTEREST_CATEGORIES: Record<string, string[]> = {
  MUSIC: ["MUSIC", "NIGHTLIFE"],
  TRAVEL: ["TRAVEL", "HIKING", "PARK", "PICNIC"],
  SPORTS: ["SPORTS", "HIKING", "BIKE"],
  GYM: ["SPORTS", "HIKING", "BIKE"],
  GAMES: ["SPORTS", "NIGHTLIFE"],
  MOVIE: ["NIGHTLIFE", "DINNER"],
  FOOD: ["DINNER", "COFFEE", "WINE", "PICNIC"],
  TECHNOLOGY: ["COFFEE"],
  ART_DESIGN: ["COFFEE", "PARK", "MUSIC"],
};

const LABEL: Record<TaxonomyKind, string> = { category: "category", interest: "interest" };

// Category and Interest are identical models; one delegate type keeps the code below shared.
const model = (kind: TaxonomyKind) => (kind === "category" ? prisma.category : (prisma.interest as unknown as typeof prisma.category));

const itemSelect = { id: true, key: true, name: true, icon: true, active: true, sortOrder: true } satisfies Prisma.CategorySelect;
export type TaxonomyItem = Prisma.CategoryGetPayload<{ select: typeof itemSelect }>;

const notFound = (kind: TaxonomyKind) => new ServiceError(HTTP_STATUS.NOT_FOUND, "NOT_FOUND", `This ${LABEL[kind]} no longer exists`);

/** "Board Games & Co" -> "BOARD_GAMES_CO" */
const toKey = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase()
    .slice(0, 40) || "ITEM";

/** Creates the starter list the first time a list is read, so a fresh database works out of the box. */
async function ensureSeeded(kind: TaxonomyKind) {
  if ((await model(kind).count()) > 0) return;
  try {
    await model(kind).createMany({ data: DEFAULTS[kind].map((item, index) => ({ ...item, sortOrder: index })) });
  } catch {
    // Another request seeded at the same moment (unique key clash): nothing to do.
  }
}

async function nameTaken(kind: TaxonomyKind, name: string, exceptId?: string) {
  const clash = await model(kind).findFirst({
    where: {
      name: equalsText(name),
      ...(exceptId && { id: { not: exceptId } }),
    },
    select: { id: true },
  });
  return !!clash;
}

/** How many plans (category) or profiles (interest) use each item. */
async function usage(kind: TaxonomyKind, items: TaxonomyItem[]) {
  if (kind === "category") {
    const groups = await prisma.plan.groupBy({ by: ["category"], _count: { _all: true } });
    const byKey = new Map(groups.map((group) => [group.category, group._count._all]));
    return (item: TaxonomyItem) => byKey.get(item.key) ?? 0;
  }
  const counts = await Promise.all(items.map((item) => prisma.user.count({ where: { interests: { has: item.name } } })));
  const byId = new Map(items.map((item, index) => [item.id, counts[index]]));
  return (item: TaxonomyItem) => byId.get(item.id) ?? 0;
}

/**
 * Numbers the items in the order of `ids` with one update command. A transaction with one update
 * per item took seconds and failed with a write conflict (P2034) when two saves overlapped.
 */
async function writeOrder(kind: TaxonomyKind, ids: string[]) {
  const objectIds = ids.map((id) => ({ $oid: id }));
  const result = await prisma.$runCommandRaw({
    update: kind === "category" ? "categories" : "interests",
    updates: [
      {
        q: { _id: { $in: objectIds } },
        u: [{ $set: { sortOrder: { $indexOfArray: [objectIds, "$_id"] }, updatedAt: "$$NOW" } }],
        multi: true,
      },
    ],
  });
  // MongoDB reports failed writes in the reply instead of failing the command.
  if (result.writeErrors) throw new Error(`Could not save the ${LABEL[kind]} order: ${JSON.stringify(result.writeErrors)}`);
}

export const taxonomyService = {
  /** Everything, in display order. Inactive items are included so old plans still show their label. */
  async list(kind: TaxonomyKind) {
    await ensureSeeded(kind);
    return model(kind).findMany({ select: itemSelect, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  },

  /** Admin table: the list plus how often each item is used. */
  async listWithUsage(kind: TaxonomyKind) {
    const items = await taxonomyService.list(kind);
    const usedBy = await usage(kind, items);
    return items.map((item) => ({ ...item, usage: usedBy(item) }));
  },

  async activeNames(kind: TaxonomyKind) {
    const items = await taxonomyService.list(kind);
    return new Set(items.filter((item) => item.active).map((item) => item.name));
  },

  /** True when `key` is a category users may pick right now. */
  async isActiveCategory(key: string) {
    await ensureSeeded("category");
    return !!(await prisma.category.findFirst({ where: { key, active: true }, select: { id: true } }));
  },

  /** Keys of all currently active categories (used to hide plans whose category was turned off). */
  /** Keys of the active categories that fit the given interests (stored on profiles by name). */
  async categoriesForInterests(interestNames: string[]) {
    if (interestNames.length === 0) return [];
    await Promise.all([ensureSeeded("category"), ensureSeeded("interest")]);
    const [interests, categories] = await Promise.all([
      prisma.interest.findMany({ where: { name: { in: interestNames } }, select: { key: true, name: true } }),
      prisma.category.findMany({ where: { active: true }, select: { key: true, name: true } }),
    ]);
    const lower = (value: string) => value.trim().toLowerCase();
    const keys = new Set(interests.flatMap((interest) => [interest.key, ...(INTEREST_CATEGORIES[interest.key] ?? [])]));
    const names = new Set(interestNames.map(lower));
    return categories.filter((category) => keys.has(category.key) || names.has(lower(category.name))).map((category) => category.key);
  },

  async activeCategoryKeys() {
    await ensureSeeded("category");
    const rows = await prisma.category.findMany({ where: { active: true }, select: { key: true } });
    return rows.map((row) => row.key);
  },

  async create(kind: TaxonomyKind, input: TaxonomyCreateInput) {
    await ensureSeeded(kind);
    if (await nameTaken(kind, input.name)) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "NAME_TAKEN", `A ${LABEL[kind]} called "${input.name}" already exists`);
    }
    // The key is derived from the name once; add a number if that key was used before.
    const base = toKey(input.name);
    const used = await model(kind).findMany({ where: { key: { startsWith: base } }, select: { key: true } });
    const usedKeys = new Set(used.map((row) => row.key));
    let key = base;
    for (let n = 2; usedKeys.has(key); n++) key = `${base}_${n}`;

    const last = await model(kind).findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    return model(kind).create({
      data: { key, name: input.name, icon: input.icon, active: true, sortOrder: (last?.sortOrder ?? -1) + 1 },
      select: itemSelect,
    });
  },

  async update(kind: TaxonomyKind, id: string, input: TaxonomyUpdateInput) {
    if (!isObjectId(id)) throw notFound(kind);
    const before = await model(kind).findUnique({ where: { id }, select: itemSelect });
    if (!before) throw notFound(kind);
    if (input.name && input.name !== before.name && (await nameTaken(kind, input.name, id))) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "NAME_TAKEN", `A ${LABEL[kind]} called "${input.name}" already exists`);
    }

    const updated = await model(kind).update({ where: { id }, data: input, select: itemSelect });

    // Profiles store interest names: rename the interest everywhere it's used.
    if (kind === "interest" && input.name && input.name !== before.name) {
      await prisma.$runCommandRaw({
        update: "users",
        updates: [
          {
            q: { interests: before.name },
            u: { $set: { "interests.$[old]": input.name } },
            arrayFilters: [{ old: before.name }],
            multi: true,
          },
        ],
      });
    }
    return updated;
  },

  /** Moves an item one place up or down in the display order. */
  async move(kind: TaxonomyKind, id: string, direction: "up" | "down") {
    const items = await taxonomyService.list(kind);
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) throw notFound(kind);
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;

    // Renumber the whole list so equal or missing sort orders can't make the swap a no-op.
    const order = items.map((item) => item.id);
    [order[index], order[target]] = [order[target], order[index]];
    await writeOrder(kind, order);
  },

  /**
   * Saves the full order from the admin list (drag and drop). `ids` must be exactly the current
   * items; if someone added or removed one meanwhile, the admin is asked to reload.
   */
  async reorder(kind: TaxonomyKind, ids: string[]) {
    const items = await taxonomyService.list(kind);
    const current = new Set(items.map((item) => item.id));
    const sameItems = ids.length === current.size && new Set(ids).size === ids.length && ids.every((id) => current.has(id));
    if (!sameItems) {
      throw new ServiceError(HTTP_STATUS.CONFLICT, "ORDER_OUTDATED", "The list changed in the meantime. Reload and try again.");
    }
    await writeOrder(kind, ids);
  },

  /** Deletes an unused item. Items in use can only be turned off, so existing plans/profiles keep their label. */
  async remove(kind: TaxonomyKind, id: string) {
    if (!isObjectId(id)) throw notFound(kind);
    const item = await model(kind).findUnique({ where: { id }, select: itemSelect });
    if (!item) throw notFound(kind);
    const inUse =
      kind === "category"
        ? await prisma.plan.count({ where: { category: item.key } })
        : await prisma.user.count({ where: { interests: { has: item.name } } });
    if (inUse > 0) {
      throw new ServiceError(
        HTTP_STATUS.CONFLICT,
        "IN_USE",
        `This ${LABEL[kind]} is used by ${inUse} ${kind === "category" ? "plan" : "profile"}${inUse === 1 ? "" : "s"}. Turn it off instead.`
      );
    }
    await model(kind).delete({ where: { id } });
    return item;
  },
};
