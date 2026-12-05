import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { userService } from "@/server/services/user.service";
import { loginSchema } from "@/server/validations/auth.schema";

/**
 * Signs in with email/username + password.
 * If 2FA is on, returns { twoFactorRequired: true, email } and the client continues at /api/auth/otp/verify.
 */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, loginSchema);
  if (response) return response;

  try {
    const result = await authService.login(data);
    if (result.twoFactorRequired) return ok({ twoFactorRequired: true, email: result.email });
    return ok({ twoFactorRequired: false, user: await userService.getMe(result.user.id) });
  } catch (error) {
    return handleAuthError(error);
  }
}
