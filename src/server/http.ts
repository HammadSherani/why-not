import { NextResponse } from "next/server";
import type { z } from "zod";
import { HTTP_STATUS } from "@/constants";
import { SESSION_COOKIE } from "@/server/auth/session-cookie";
import type { ApiResponse } from "@/types";

export function ok<T>(data: T, status: number = HTTP_STATUS.OK) {
  return NextResponse.json<ApiResponse<T>>({ success: true, data }, { status });
}

export function fail(status: number, error: string, extra?: { code?: string; issues?: Record<string, string[] | undefined>; retryAfterSeconds?: number }) {
  return NextResponse.json<ApiResponse<never>>({ success: false, error, ...extra }, { status });
}

/** 401, and clears any session cookie: if one was sent it is expired or revoked. */
export function unauthorized() {
  const response = fail(HTTP_STATUS.UNAUTHORIZED, "Not signed in", { code: "UNAUTHORIZED" });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

/**
 * Parses a JSON body against a Zod schema.
 * Returns `{ data }` on success or `{ response }` with a 400 to return as-is.
 */
export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S
): Promise<{ data: z.infer<S>; response?: never } | { data?: never; response: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { response: fail(HTTP_STATUS.BAD_REQUEST, "Invalid JSON body") };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issues = (parsed.error.flatten() as { fieldErrors: Record<string, string[] | undefined> }).fieldErrors;
    return { response: fail(HTTP_STATUS.BAD_REQUEST, "Validation failed", { issues }) };
  }
  return { data: parsed.data };
}

/** Like parseBody, for the URL query string. */
export function parseQuery<S extends z.ZodType>(
  req: Request,
  schema: S
): { data: z.infer<S>; response?: never } | { data?: never; response: NextResponse } {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = schema.safeParse(params);
  if (!parsed.success) {
    const issues = (parsed.error.flatten() as { fieldErrors: Record<string, string[] | undefined> }).fieldErrors;
    return { response: fail(HTTP_STATUS.BAD_REQUEST, "Invalid query", { issues }) };
  }
  return { data: parsed.data };
}
