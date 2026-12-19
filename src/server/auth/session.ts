import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { signToken, verifyToken } from "@/server/auth/jwt";
import { SESSION_COOKIE } from "@/server/auth/session-cookie";

export { SESSION_COOKIE };
const DAY = 60 * 60 * 24;
const SESSION_TTL = 7 * DAY;
const REMEMBER_TTL = 30 * DAY;

/** Issues a session JWT for the user and stores it in an httpOnly cookie. */
export async function createSession(user: { id: string; tokenVersion: number }, remember = false) {
  const maxAge = remember ? REMEMBER_TTL : SESSION_TTL;
  const token = await signToken({ sub: user.id, tv: user.tokenVersion, typ: "session" }, maxAge);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Data Access Layer entry point: the signed-in user, or null.
 * Checks the DB so revoked sessions (tokenVersion bump), deleted and suspended accounts are rejected.
 */
export const getCurrentUser = cache(async () => {
  const user = await sessionAccount();
  return user && !user.suspendedAt ? user : null;
});

/**
 * A still-valid session whose account an admin deactivated: these users are shown the
 * "account inactive" screen (with the reason) instead of a plain sign-in page.
 */
export const getDeactivatedUser = cache(async () => {
  const user = await sessionAccount();
  return user?.suspendedAt ? user : null;
});

/** The account behind a valid session cookie (deleted accounts and revoked sessions excluded). */
const sessionAccount = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = await verifyToken(token, "session");
  if (!payload) return null;

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.deletedAt || user.tokenVersion !== payload.tv) return null;
  return user;
});

export const ACCOUNT_INACTIVE_PATH = "/account-inactive";

/** Where a page sends a visitor without a usable session. */
export async function signedOutPath() {
  return (await getDeactivatedUser()) ? ACCOUNT_INACTIVE_PATH : "/auth/login";
}
