import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Atlas (or a router/firewall on the way) silently drops connections that sit idle for ~2 minutes.
 * Prisma would then send the next query down the dead socket and fail with
 * "connection forcibly closed by the remote host (os error 10054)". Retiring idle connections
 * ourselves after 60s makes the driver open a fresh one instead. An explicit value in
 * DATABASE_URL wins.
 */
function withIdleTimeout(url: string | undefined) {
  if (!url || /[?&]maxIdleTimeMS=/i.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}maxIdleTimeMS=60000`;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: withIdleTimeout(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
