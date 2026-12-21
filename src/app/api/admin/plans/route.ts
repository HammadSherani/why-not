import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminDashboardService } from "@/server/services/admin-dashboard.service";
import { adminPlansQuerySchema } from "@/server/validations/admin.schema";

/** Plans table: ?q= search, ?status= tab, ?category=, ?sort=, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { data, response: invalid } = parseQuery(req, adminPlansQuerySchema);
  if (invalid) return invalid;

  try {
    return ok(await adminDashboardService.plans(data));
  } catch (error) {
    return handleServiceError(error);
  }
}
