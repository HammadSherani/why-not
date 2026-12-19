import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { taxonomyService } from "@/server/services/taxonomy.service";
import { taxonomyCreateSchema } from "@/server/validations/taxonomy.schema";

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
  const { response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, taxonomyCreateSchema);
  if (body.response) return body.response;
  try {
    return ok(await taxonomyService.create("category", body.data), HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}
