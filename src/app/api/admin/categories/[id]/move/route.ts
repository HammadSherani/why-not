import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminLogService } from "@/server/services/admin-log.service";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { taxonomyMoveSchema } from "@/server/validations/taxonomy.schema";

type Params = { params: Promise<{ id: string }> };

/** Reorders a category up or down. Body: { direction: "up" | "down" }. */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyMoveSchema);
  if (body.response) return body.response;
  try {
    await taxonomyService.move("category", (await params).id, body.data.direction);
    await adminLogService.record({ adminId: admin.id, action: "CATEGORIES_REORDERED", target: "Categories", href: "/admin/categories" });
    return ok({ moved: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
