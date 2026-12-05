import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { forgotPasswordSchema } from "@/server/validations/auth.schema";
import { clientIp, limit, rateRules } from "@/server/rate-limit";

/** Emails a RESET_PASSWORD code if the account exists. The response is the same either way. */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, forgotPasswordSchema);
  if (response) return response;

  const limited = await limit([rateRules.otpSendIp, clientIp(req)]);
  if (limited) return limited;

  try {
    await authService.sendOtp(data.email, "RESET_PASSWORD");
    return ok({ sent: true });
  } catch (error) {
    return handleAuthError(error);
  }
}
