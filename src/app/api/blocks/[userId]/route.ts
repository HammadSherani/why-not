import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { safetyService } from "@/server/services/safety.service";

type Params = { params: Promise<{ userId: string }> };

/** Unblock. Idempotent. */
export async function DELETE(_req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { userId } = await params;
  try {
    await safetyService.unblock(user.id, userId);
    return ok({ blocked: false });
  } catch (error) {
    return handleServiceError(error);
  }
}
