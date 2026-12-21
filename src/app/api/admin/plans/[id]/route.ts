import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

type Params = { params: Promise<{ id: string }> };

/** Full plan detail for admin: plan info, organizer, match/participant, and all requests. */
export async function GET(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return ok(await adminService.planDetail((await params).id));
  } catch (error) {
    return handleServiceError(error);
  }
}
