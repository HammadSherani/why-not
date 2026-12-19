import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { deleteUserSchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ id: string }> };

/** One user's full admin view: profile, activity, recent plans and KYC history. */
export async function GET(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    return ok(await adminService.userDetail(id));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Delete the account and what the user made (see adminService.deleteUser). Body: { reason? } */
export async function DELETE(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await parseBody(req, deleteUserSchema);
  if (body.response) return body.response;
  try {
    await adminService.deleteUser(id, admin.id, body.data.reason || undefined);
    return ok({ deleted: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
