import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { safetyService } from "@/server/services/safety.service";

type Params = { params: Promise<{ userId: string }> };

/** Unblock. Idempotent. */
export async function DELETE(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { userId } = await params;
  try {
    await safetyService.unblock(user.id, userId);
    return ok({ blocked: false });
  } catch (error) {
    return handleServiceError(error);
  }
}
