import { HTTP_STATUS } from "@/constants";
import { ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { safetyService } from "@/server/services/safety.service";
import { reportSchema } from "@/server/validations/chat.schema";

/** Report a user (and block them). Body: { userId, matchId?, reason, details? } */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, reportSchema);
  if (response) return response;

  try {
    await safetyService.report(user.id, data);
    return ok({ reported: true, blocked: true }, HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}
