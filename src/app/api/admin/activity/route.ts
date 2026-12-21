import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminDashboardService } from "@/server/services/admin-dashboard.service";
import { activityQuerySchema } from "@/server/validations/admin.schema";

/** Audit log: ?q= search, ?type=, ?within= days, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { data, response: invalid } = parseQuery(req, activityQuerySchema);
  if (invalid) return invalid;

  try {
    return ok(await adminDashboardService.events(data));
  } catch (error) {
    return handleServiceError(error);
  }
}
