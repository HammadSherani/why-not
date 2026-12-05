import { ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { safetyService } from "@/server/services/safety.service";
import { blockSchema } from "@/server/validations/chat.schema";

/** People the signed-in user has blocked. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  try {
    return ok(await safetyService.listBlocked(user.id));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Body: { userId } */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, blockSchema);
  if (response) return response;

  try {
    await safetyService.block(user.id, data.userId);
    return ok({ blocked: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
