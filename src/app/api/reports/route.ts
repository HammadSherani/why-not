import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { limit, rateRules } from "@/server/rate-limit";
import { safetyService } from "@/server/services/safety.service";
import { reportSchema } from "@/server/validations/chat.schema";

/** Report a user (and block them). Body: { userId, matchId?, reason, details? } */
export async function POST(req: Request) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  const { data, response } = await parseBody(req, reportSchema);
  if (response) return response;
  const limited = await limit([rateRules.reports, user.id]);
  if (limited) return limited;

  try {
    await safetyService.report(user.id, data);
    return ok({ reported: true, blocked: true }, HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}
