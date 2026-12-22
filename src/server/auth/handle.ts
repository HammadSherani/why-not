import { HTTP_STATUS } from "@/constants";
import { fail } from "@/server/http";
import { OtpCooldownError, OtpDeliveryError } from "@/server/auth/otp";
import { formatWait } from "@/server/rate-limit";
import { AuthError } from "@/server/services/auth.service";

/** Maps known auth errors to API responses; anything else becomes a logged 500. */
export function handleAuthError(error: unknown) {
  if (error instanceof AuthError) return fail(error.status, error.message, { code: error.code });
  if (error instanceof OtpCooldownError) {
    const response = fail(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      `${error.message}. Please try again in ${formatWait(error.retryAfterSeconds)}.`,
      { code: "OTP_COOLDOWN", retryAfterSeconds: error.retryAfterSeconds }
    );
    response.headers.set("Retry-After", String(error.retryAfterSeconds));
    return response;
  }
  if (error instanceof OtpDeliveryError) {
    return fail(HTTP_STATUS.SERVICE_UNAVAILABLE, error.message, { code: "EMAIL_NOT_SENT" });
  }
  console.error(error);
  return fail(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.");
}
