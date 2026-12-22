import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { sendOtpSchema } from "@/server/validations/auth.schema";
import { clientIp, limit, rateRules } from "@/server/rate-limit";

/** (Re)sends a code. Deleted, deactivated and (for password reset) unknown accounts get a clear error. */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, sendOtpSchema);
  if (response) return response;

  const limited = await limit([rateRules.otpSendIp, clientIp(req)]);
  if (limited) return limited;

  try {
    await authService.sendOtp(data.email, data.purpose);
    return ok({ sent: true });
  } catch (error) {
    return handleAuthError(error);
  }
}
