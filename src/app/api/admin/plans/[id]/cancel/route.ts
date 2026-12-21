import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

type Params = { params: Promise<{ id: string }> };

/** Cancels a live plan for moderation. */
export async function POST(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    await adminService.cancelPlan((await params).id);
    return ok({ cancelled: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
