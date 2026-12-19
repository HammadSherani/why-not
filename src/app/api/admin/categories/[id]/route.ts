import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { taxonomyUpdateSchema } from "@/server/validations/taxonomy.schema";

type Params = { params: Promise<{ id: string }> };

/** Updates a category's name, icon or visibility. Body: { name?, icon?, active? }. */
export async function PATCH(req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyUpdateSchema);
  if (body.response) return body.response;
  try {
    return ok(await taxonomyService.update("category", (await params).id, body.data));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Deletes an unused category (categories in use must be hidden instead). */
export async function DELETE(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    await taxonomyService.remove("category", (await params).id);
    return ok({ deleted: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
