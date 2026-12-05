import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { reportsQuerySchema } from "@/server/validations/admin.schema";

/** Reports by status (?status=OPEN by default). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, reportsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminService.listReports(query.data.status));
  } catch (error) {
    return handleServiceError(error);
  }
}
