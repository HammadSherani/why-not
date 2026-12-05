import type { ApiResponse } from "@/types";

/** POSTs JSON and returns the API envelope. Network failures become an ApiError too. */
export async function apiPost<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return { success: false, error: "Network error. Check your connection and try again." };
  }
}

/** First field error if validation failed, else the general error message. */
export function errorMessage(result: Extract<ApiResponse<unknown>, { success: false }>) {
  const firstIssue = result.issues && Object.values(result.issues).find((messages) => messages?.length)?.[0];
  return firstIssue ?? result.error;
}

// ─── Auth flow state between signup/forgot → OTP → create-password ────────────
// Kept in sessionStorage (not the URL) so emails and reset tokens don't land in history or logs.

export type OtpFlowPurpose = "SIGNUP" | "RESET_PASSWORD" | "TWO_FACTOR";

export interface AuthFlow {
  email: string;
  purpose: OtpFlowPurpose;
  remember?: boolean;
  resetToken?: string;
  next?: string;
}

const FLOW_KEY = "whynot:auth-flow";

export function saveAuthFlow(flow: AuthFlow) {
  sessionStorage.setItem(FLOW_KEY, JSON.stringify(flow));
}

export function readAuthFlow(): AuthFlow | null {
  try {
    const raw = sessionStorage.getItem(FLOW_KEY);
    return raw ? (JSON.parse(raw) as AuthFlow) : null;
  } catch {
    return null;
  }
}

export function clearAuthFlow() {
  sessionStorage.removeItem(FLOW_KEY);
}

/** Only allow same-site relative redirects (blocks `//evil.com` and absolute URLs). */
export function safeNext(next: string | null | undefined, fallback = "/discover") {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
