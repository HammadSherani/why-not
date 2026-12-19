import { NextResponse, type NextRequest } from "next/server";
import { verifyToken } from "@/server/auth/jwt";
import { SESSION_COOKIE } from "@/server/auth/session-cookie";

// Optimistic checks only (cookie signature + expiry, no DB). Route handlers and pages
// still call getCurrentUser() for the real check.
//
// Login/sign-up are deliberately NOT redirected away for signed-in users: a cookie can be
// cryptographically valid but revoked (password changed elsewhere, account deleted), and
// redirecting on it would lock the user out of the login page.

const protectedPrefixes = [
  "/discover",
  "/chat",
  "/plan",
  "/profile",
  "/users",
  "/admin",
  "/auth/profile-setup",
  "/verification",
  "/notifications",
];

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const session = await verifyToken(req.cookies.get(SESSION_COOKIE)?.value, "session");

  if (!session && protectedPrefixes.some((prefix) => matches(path, prefix))) {
    const url = new URL("/auth/login", req.nextUrl);
    url.searchParams.set("next", path + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/discover/:path*",
    "/chat/:path*",
    "/plan/:path*",
    "/profile/:path*",
    "/users/:path*",
    "/admin/:path*",
    "/auth/profile-setup/:path*",
    "/verification/:path*",
    "/notifications/:path*",
  ],
};
