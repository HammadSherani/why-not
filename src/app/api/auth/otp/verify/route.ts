import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { userService } from "@/server/services/user.service";
import { verifyOtpSchema } from "@/server/validations/auth.schema";
import { clientIp, limit, rateRules } from "@/server/rate-limit";

/**
 * SIGNUP / TWO_FACTOR: verifies the code and signs the user in -> { user }.
 * RESET_PASSWORD: verifies the code -> { resetToken } for POST /api/auth/reset-password.
 */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, verifyOtpSchema);
  if (response) return response;

  const limited = await limit(
    [rateRules.otpVerifyIp, clientIp(req)],
    [rateRules.otpVerifyEmail, `${data.purpose}:${data.email}`]
  );
  if (limited) return limited;

  try {
    const result = await authService.verifyOtp(data.email, data.purpose, data.code, data.remember);
    if ("resetToken" in result) return ok({ resetToken: result.resetToken });
    return ok({ user: await userService.getMe(result.user.id) });
  } catch (error) {
    return handleAuthError(error);
  }
}
