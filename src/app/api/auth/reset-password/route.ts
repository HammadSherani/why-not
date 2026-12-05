import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { userService } from "@/server/services/user.service";
import { resetPasswordSchema } from "@/server/validations/auth.schema";
import { clientIp, limit, rateRules } from "@/server/rate-limit";

/** Sets a new password using the token from OTP verify, logs out other sessions, signs this one in. */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, resetPasswordSchema);
  if (response) return response;

  const limited = await limit([rateRules.resetPasswordIp, clientIp(req)]);
  if (limited) return limited;

  try {
    const { user } = await authService.resetPassword(data.resetToken, data.password);
    return ok({ user: await userService.getMe(user.id) });
  } catch (error) {
    return handleAuthError(error);
  }
}
