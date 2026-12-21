import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

type Params = { params: Promise<{ id: string }> };

/** Permanently deletes a trashed account and its data/images. */
export async function DELETE(_req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await adminService.permanentlyDeleteUser(id, admin.id);
    return ok({ deleted: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
