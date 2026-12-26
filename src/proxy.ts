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

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;

  // CSRF defence in depth. The SameSite=Lax cookie already keeps other sites from acting as the
  // user, but a cross-site POST still reached the API without it, got a 401 and that reply cleared
  // the session cookie: any site could log a visitor out. Browsers mark such requests.
  if (path.startsWith("/api/")) {
    if (!SAFE_METHODS.has(req.method) && req.headers.get("sec-fetch-site") === "cross-site") {
      return NextResponse.json(
        { success: false, error: "Cross-site requests are not allowed.", code: "CROSS_SITE" },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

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
    "/api/:path*",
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
