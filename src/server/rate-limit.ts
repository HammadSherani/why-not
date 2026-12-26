import { prisma } from "@/lib/prisma";
import { HTTP_STATUS } from "@/constants";
import { fail } from "@/server/http";

/**
 * Fixed-window rate limiting stored in MongoDB, so limits hold across server instances
 * (an in-memory counter would reset on every serverless cold start).
 */
export interface RateRule {
  /** Key prefix, e.g. "login-ip". */
  name: string;
  /** Requests allowed per window. */
  limit: number;
  windowMs: number;
  /** Shown to the user when the limit is hit. */
  message: string;
}

const MINUTE = 60 * 1000;

export const rateRules = {
  loginIp: { name: "login-ip", limit: 30, windowMs: 15 * MINUTE, message: "Too many sign-in attempts" },
  /** Counts failed passwords only, so a user who signs in normally is never blocked. */
  loginFailures: { name: "login-fail", limit: 8, windowMs: 15 * MINUTE, message: "Too many incorrect passwords" },
  signupIp: { name: "signup-ip", limit: 10, windowMs: 60 * MINUTE, message: "Too many sign-ups from this network" },
  otpSendIp: { name: "otp-send-ip", limit: 20, windowMs: 60 * MINUTE, message: "Too many code requests" },
  /** Every code emailed to one address, whichever route triggered it. */
  otpEmail: { name: "otp-email", limit: 6, windowMs: 60 * MINUTE, message: "Too many codes sent to this email" },
  otpVerifyIp: { name: "otp-verify-ip", limit: 30, windowMs: 15 * MINUTE, message: "Too many code attempts" },
  otpVerifyEmail: { name: "otp-verify-email", limit: 10, windowMs: 15 * MINUTE, message: "Too many code attempts" },
  resetPasswordIp: { name: "reset-ip", limit: 10, windowMs: 15 * MINUTE, message: "Too many password resets" },
  changePassword: { name: "change-password", limit: 5, windowMs: 15 * MINUTE, message: "Too many password attempts" },
  messages: { name: "messages", limit: 30, windowMs: MINUTE, message: "You're sending messages too fast" },
  /** Live "is this username free?" checks while typing (debounced on the client). */
  usernameCheck: { name: "username-check", limit: 60, windowMs: MINUTE, message: "Too many username checks" },
  /** KYC selfie submissions (first try and resubmissions after a rejection). */
  kycSubmit: { name: "kyc-submit", limit: 5, windowMs: 60 * MINUTE, message: "Too many verification attempts" },
  /** Reports against other users. */
  reports: { name: "reports", limit: 10, windowMs: 60 * MINUTE, message: "Too many reports" },
  planCreate: { name: "plan-create", limit: 10, windowMs: 60 * MINUTE, message: "You're creating plans too fast" },
  joinRequest: { name: "join-request", limit: 40, windowMs: 60 * MINUTE, message: "You're sending requests too fast" },
  /** Upload signatures: one per photo. */
  uploadSign: { name: "upload-sign", limit: 40, windowMs: 60 * MINUTE, message: "Too many uploads" },
  /** Turning push notifications on/off for a browser. */
  pushDevice: { name: "push-device", limit: 20, windowMs: 15 * MINUTE, message: "Too many notification changes" },
  /** Home page "Featured Plans" (public). */
  todayPlansIp: { name: "today-plans-ip", limit: 60, windowMs: MINUTE, message: "Too many requests" },
  /** "Send test notification" in Preferences. */
  pushTest: { name: "push-test", limit: 5, windowMs: 15 * MINUTE, message: "Too many test notifications. Try again later." },
  /** Public contact form: per network and per sender address. */
  contactIp: { name: "contact-ip", limit: 5, windowMs: 60 * MINUTE, message: "Too many messages. Please try again later." },
  contactEmail: { name: "contact-email", limit: 3, windowMs: 60 * MINUTE, message: "Too many messages from this email. Please try again later." },
  /**
   * Not a block: the host hears about one person's request to one plan once per 6 hours, so
   * withdrawing and asking again can't flood their bell and phone. Keyed by requester + plan.
   */
  requestNotify: { name: "request-notify", limit: 1, windowMs: 360 * MINUTE, message: "" },
} satisfies Record<string, RateRule>;

export interface RateResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const keyOf = (rule: RateRule, id: string) => `${rule.name}:${id.toLowerCase()}`;

/** Reads a date from a raw MongoDB reply (extended JSON). */
function rawDate(value: unknown) {
  const date = (value as { $date?: string | { $numberLong: string } } | undefined)?.$date;
  if (typeof date === "string") return new Date(date);
  if (date && typeof date === "object") return new Date(Number(date.$numberLong));
  return null;
}

/**
 * Counts one request against `rule` for `id` and says whether it is still within the limit.
 * One atomic findAndModify: it bumps a live window or starts a new one, so parallel requests
 * are all counted and never conflict (Prisma's upsert on MongoDB runs a transaction that does).
 */
export async function hit(rule: RateRule, id: string): Promise<RateResult> {
  const now = new Date();
  const live = { $gt: ["$resetAt", { $date: now.toISOString() }] };

  const reply = (await prisma.$runCommandRaw({
    findAndModify: "rate_limits",
    query: { key: keyOf(rule, id) },
    upsert: true,
    new: true,
    update: [
      {
        $set: {
          count: { $cond: [live, { $add: ["$count", 1] }, 1] },
          resetAt: { $cond: [live, "$resetAt", { $date: new Date(now.getTime() + rule.windowMs).toISOString() }] },
        },
      },
    ],
  })) as { value?: { count?: number; resetAt?: unknown } };

  const count = reply.value?.count ?? 1;
  const resetAt = rawDate(reply.value?.resetAt) ?? now;
  if (count === 1 && Math.random() < 0.01) void sweepExpired();
  if (count <= rule.limit) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: secondsUntil(resetAt, now) };
}

/** Checks `rule` for `id` without counting a request: allowed while there is room for one more. */
export async function peek(rule: RateRule, id: string): Promise<RateResult> {
  const now = new Date();
  const row = await prisma.rateLimit.findUnique({ where: { key: keyOf(rule, id) } });
  if (!row || row.resetAt <= now || row.count < rule.limit) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: secondsUntil(row.resetAt, now) };
}

const secondsUntil = (date: Date, now: Date) => Math.max(1, Math.ceil((date.getTime() - now.getTime()) / 1000));

/** Old rows are harmless but would pile up; clear them now and then. */
async function sweepExpired() {
  await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
}

export function formatWait(seconds: number) {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export function tooManyRequests(rule: RateRule, retryAfterSeconds: number) {
  const response = fail(
    HTTP_STATUS.TOO_MANY_REQUESTS,
    `${rule.message}. Please try again in ${formatWait(retryAfterSeconds)}.`,
    { code: "RATE_LIMITED", retryAfterSeconds }
  );
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}

/**
 * Counts the request against every [rule, id] pair and returns a 429 response for the
 * first one over its limit, or null when the request may go ahead.
 */
export async function limit(...checks: [RateRule, string][]) {
  for (const [rule, id] of checks) {
    const result = await hit(rule, id);
    if (!result.allowed) return tooManyRequests(rule, result.retryAfterSeconds);
  }
  return null;
}

/** Like `limit`, without counting: for limits that only count failures. */
export async function checkLimit(rule: RateRule, id: string) {
  const result = await peek(rule, id);
  return result.allowed ? null : tooManyRequests(rule, result.retryAfterSeconds);
}

/** The caller's IP from the proxy headers (Vercel and most hosts set x-forwarded-for). */
export function clientIp(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}
