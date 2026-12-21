import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminLogService } from "@/server/services/admin-log.service";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { taxonomyUpdateSchema } from "@/server/validations/taxonomy.schema";

type Params = { params: Promise<{ id: string }> };

/** Updates a category's name, icon or visibility. Body: { name?, icon?, active? }. */
export async function PATCH(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyUpdateSchema);
  if (body.response) return body.response;
  try {
    const updated = await taxonomyService.update("category", (await params).id, body.data);
    await adminLogService.record({
      adminId: admin.id,
      action: "CATEGORY_UPDATED",
      target: updated.name,
      href: "/admin/categories",
      note: body.data.active === undefined ? null : body.data.active ? "Turned on" : "Turned off",
    });
    return ok(updated);
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Deletes an unused category (categories in use must be hidden instead). */
export async function DELETE(_req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  try {
    const removed = await taxonomyService.remove("category", (await params).id);
    await adminLogService.record({ adminId: admin.id, action: "CATEGORY_DELETED", target: removed.name, href: "/admin/categories" });
    return ok({ deleted: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
