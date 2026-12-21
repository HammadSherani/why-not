/**
 * Case-insensitive text filters. On MongoDB, Prisma turns these into a regular expression without
 * escaping the text, so "(" would crash the query and "." or ".*" would match other values.
 */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const containsText = (text: string) => ({ contains: escapeRegex(text), mode: "insensitive" as const });
export const equalsText = (text: string) => ({ equals: escapeRegex(text), mode: "insensitive" as const });
