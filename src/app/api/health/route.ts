import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 3_000;

/** For uptime monitors: 200 only while the app can reach its database, otherwise 503. */
export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$runCommandRaw({ ping: 1 }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database ping timed out")), TIMEOUT_MS);
      }),
    ]);
    return NextResponse.json({ status: "ok", database: "ok", timestamp: new Date().toISOString() });
  } catch (error) {
    console.error("Health check failed", error);
    return NextResponse.json({ status: "error", database: "unreachable", timestamp: new Date().toISOString() }, { status: 503 });
  } finally {
    clearTimeout(timer);
  }
}
