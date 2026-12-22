import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { OtpCooldownError } from "@/server/auth/otp";
import { authService } from "@/server/services/auth.service";
import { forgotPasswordSchema } from "@/server/validations/auth.schema";
import { clientIp, limit, rateRules } from "@/server/rate-limit";

/**
 * Emails a RESET_PASSWORD code. Unknown, deleted and deactivated accounts get a clear error.
 * Pressing Continue again within the resend cooldown is not an error: the code just sent still works,
 * so the user goes on to the code screen with the remaining wait.
 */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, forgotPasswordSchema);
  if (response) return response;

  const limited = await limit([rateRules.otpSendIp, clientIp(req)]);
  if (limited) return limited;

  try {
    await authService.sendOtp(data.email, "RESET_PASSWORD");
    return ok({ sent: true });
  } catch (error) {
    if (error instanceof OtpCooldownError && error.codeStillValid) {
      return ok({ sent: true, retryAfterSeconds: error.retryAfterSeconds });
    }
    return handleAuthError(error);
  }
}
