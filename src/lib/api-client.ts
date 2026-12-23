import { OTP } from "@/constants";
import { checkImageFile } from "@/lib/image-validation";
import type { ApiResponse, Photo } from "@/types";

/** Sends JSON and returns the API envelope. Network and server failures become an ApiError too. */
export async function apiRequest<T>(method: string, url: string, body?: unknown): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // Only a request that never got an answer is a network problem.
    return { success: false, error: "Network error. Check your connection and try again." };
  }

  try {
    const result = (await res.json()) as ApiResponse<T>;
    // Access was taken away or not granted yet (e.g. KYC pending): the landing page shows the status.
    if (!result.success && result.code === "KYC_REQUIRED" && typeof window !== "undefined" && window.location.pathname !== "/") {
      // A full load on purpose: the server layouts re-check access and render the status banner.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    }
    // An admin deactivated the account: show the explanation screen.
    if (!result.success && result.code === "ACCOUNT_INACTIVE" && typeof window !== "undefined" && window.location.pathname !== "/account-inactive") {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/account-inactive");
    }
    return result;
  } catch {
    // The server answered, but not with our JSON envelope (e.g. an unhandled error page).
    return { success: false, error: "Something went wrong on our side. Please try again.", code: `HTTP_${res.status}` };
  }
}

export const apiGet = <T>(url: string) => apiRequest<T>("GET", url);
export const apiPost = <T>(url: string, body?: unknown) => apiRequest<T>("POST", url, body);
export const apiPatch = <T>(url: string, body: unknown) => apiRequest<T>("PATCH", url, body);
export const apiDelete = <T>(url: string) => apiRequest<T>("DELETE", url);

// ─── Image uploads (browser -> Cloudinary, signed by our API) ─────────────────

export { IMAGE_MAX_BYTES as MAX_IMAGE_BYTES } from "@/lib/image-validation";

export type UploadKind = "profile" | "selfie" | "plan";

interface UploadSignature {
  uploadUrl: string;
  apiKey: string;
  /** Signed upload parameters (folder, timestamp, type, allowed formats, size cap): sent as they are. */
  params: Record<string, string | number>;
  signature: string;
}

/** Uploads an image and returns the Photo to save, or throws an Error with a user-facing message. */
export async function uploadImage(file: File, kind: UploadKind): Promise<Photo> {
  const invalid = await checkImageFile(file);
  if (invalid) throw new Error(invalid);

  const signed = await apiPost<UploadSignature>("/api/uploads/sign", { kind });
  if (!signed.success) throw new Error(signed.error);

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signed.data.apiKey);
  for (const [key, value] of Object.entries(signed.data.params)) form.append(key, String(value));
  form.append("signature", signed.data.signature);

  try {
    const res = await fetch(signed.data.uploadUrl, { method: "POST", body: form });
    const json = (await res.json()) as { secure_url?: string; public_id?: string; error?: { message: string } };
    if (!res.ok || !json.secure_url || !json.public_id) throw new Error(json.error?.message ?? "Upload failed");
    return { url: json.secure_url, publicId: json.public_id };
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : "Upload failed");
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
  /** Epoch ms when "Resend code" unlocks. Stored so a page refresh doesn't reset the countdown. */
  resendAt?: number;
}

const FLOW_KEY = "whynot:auth-flow";

/** Timer fields for a code that was just sent. The server stays the authority: it answers 429 if early. */
export function otpSentTimers(now = Date.now()): Pick<AuthFlow, "resendAt"> {
  return { resendAt: now + OTP.RESEND_COOLDOWN_SECONDS * 1000 };
}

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

/**
 * Only allow same-site relative redirects. Parsing (instead of checking for "//") also blocks
 * `/\evil.com`, which browsers read as `//evil.com`, and tabs/newlines hidden in the path.
 */
export function safeNext(next: string | null | undefined, fallback = "/discover") {
  if (!next || !next.startsWith("/")) return fallback;
  const base = "http://same-site.invalid";
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
