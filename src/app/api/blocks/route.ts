import { ok, parseBody } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { safetyService } from "@/server/services/safety.service";
import { blockSchema } from "@/server/validations/chat.schema";

/** People the signed-in user has blocked. */
export async function GET() {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  try {
    return ok(await safetyService.listBlocked(user.id));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Body: { userId } */
export async function POST(req: Request) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  const { data, response } = await parseBody(req, blockSchema);
  if (response) return response;

  try {
    await safetyService.block(user.id, data.userId);
    return ok({ blocked: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
