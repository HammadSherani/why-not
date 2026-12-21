import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminReportsService } from "@/server/services/admin-reports.service";
import { reportsQuerySchema } from "@/server/validations/admin.schema";

/** Reports: ?status= (OPEN by default), ?q=, ?reason=, ?within= days, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, reportsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminReportsService.list(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}
