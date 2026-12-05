import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { AuthError, authService } from "@/server/services/auth.service";
import { userService } from "@/server/services/user.service";
import { loginSchema } from "@/server/validations/auth.schema";
import { checkLimit, clientIp, hit, limit, rateRules } from "@/server/rate-limit";

/**
 * Signs in with email/username + password.
 * If 2FA is on, returns { twoFactorRequired: true, email } and the client continues at /api/auth/otp/verify.
 */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, loginSchema);
  if (response) return response;

  const identifier = data.identifier.trim().toLowerCase();
  const limited =
    (await limit([rateRules.loginIp, clientIp(req)])) ?? (await checkLimit(rateRules.loginFailures, identifier));
  if (limited) return limited;

  try {
    const result = await authService.login(data);
    if (result.twoFactorRequired) return ok({ twoFactorRequired: true, email: result.email });
    return ok({ twoFactorRequired: false, user: await userService.getMe(result.user.id) });
  } catch (error) {
    if (error instanceof AuthError && error.code === "INVALID_CREDENTIALS") {
      await hit(rateRules.loginFailures, identifier);
    }
    return handleAuthError(error);
  }
}
