import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

type Params = { params: Promise<{ id: string }> };

/** Restores a soft-deleted account from Trash. */
export async function POST(_req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await adminService.restoreUser(id, admin.id);
    return ok({ restored: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
