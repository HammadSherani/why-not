import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { suspendSchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ id: string }> };

/** Suspend. Body: { reason } */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await parseBody(req, suspendSchema);
  if (body.response) return body.response;
  try {
    await adminService.suspendUser(id, admin.id, body.data.reason);
    return ok({ suspended: true });
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Lift a suspension. */
export async function DELETE(_req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await adminService.unsuspendUser(id, admin.id);
    return ok({ suspended: false });
  } catch (error) {
    return handleServiceError(error);
  }
}
