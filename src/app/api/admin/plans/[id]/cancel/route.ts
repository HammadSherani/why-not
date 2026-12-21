import { ok, parseBody } from "@/server/http";
import { cancelPlanSchema } from "@/server/validations/admin.schema";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

type Params = { params: Promise<{ id: string }> };

/** Cancels a live plan for moderation. Body: { reason }, shown to the organizer. */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, cancelPlanSchema);
  if (body.response) return body.response;
  try {
    await adminService.cancelPlan((await params).id, admin.id, body.data.reason);
    return ok({ cancelled: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
