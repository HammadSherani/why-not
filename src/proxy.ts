import { NextResponse, type NextRequest } from "next/server";
import { verifyToken } from "@/server/auth/jwt";
import { SESSION_COOKIE } from "@/server/auth/session-cookie";

// Optimistic checks only (cookie signature + expiry, no DB). Route handlers and pages
// still call getCurrentUser() for the real check.

const protectedPrefixes = ["/discover", "/chat", "/plan", "/profile", "/auth/profile-setup"];
const guestOnlyPaths = ["/auth/login", "/auth/sign-up"];

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const session = await verifyToken(req.cookies.get(SESSION_COOKIE)?.value, "session");

  if (!session && protectedPrefixes.some((prefix) => matches(path, prefix))) {
    const url = new URL("/auth/login", req.nextUrl);
    url.searchParams.set("next", path + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (session && guestOnlyPaths.some((prefix) => matches(path, prefix))) {
    return NextResponse.redirect(new URL("/discover", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/discover/:path*", "/chat/:path*", "/plan/:path*", "/profile/:path*", "/auth/:path*"],
};
