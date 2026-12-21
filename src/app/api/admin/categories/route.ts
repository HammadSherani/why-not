import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminLogService } from "@/server/services/admin-log.service";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { taxonomyCreateSchema, taxonomyReorderSchema } from "@/server/validations/taxonomy.schema";

/** Lists all categories with usage counts. */
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return ok(await taxonomyService.listWithUsage("category"));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Creates a new category. Body: { name, icon }. */
export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyCreateSchema);
  if (body.response) return body.response;
  try {
    const created = await taxonomyService.create("category", body.data);
    await adminLogService.record({ adminId: admin.id, action: "CATEGORY_CREATED", target: created.name, href: "/admin/categories" });
    return ok(created, HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Saves the order users see. Body: { ids } with every category, in the new order. */
export async function PUT(req: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyReorderSchema);
  if (body.response) return body.response;
  try {
    await taxonomyService.reorder("category", body.data.ids);
    await adminLogService.record({ adminId: admin.id, action: "CATEGORIES_REORDERED", target: "Categories", href: "/admin/categories" });
    return ok({ reordered: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
