import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminDashboardService } from "@/server/services/admin-dashboard.service";
import { adminService } from "@/server/services/admin.service";
import { dashboardQuerySchema } from "@/server/validations/admin.schema";

const RECENT_ACTIVITY = 6;

/** Everything the dashboard shows: cards, sign-up chart, plans overview, recent activity and alerts. */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { data, response: invalid } = parseQuery(req, dashboardQuerySchema);
  if (invalid) return invalid;

  try {
    const [cards, registrations, plans, activity, stats] = await Promise.all([
      adminDashboardService.cards(data.range),
      adminDashboardService.registrations(data.chart, data.tz),
      adminDashboardService.plansOverview(),
      adminDashboardService.activity(RECENT_ACTIVITY),
      adminService.stats(),
    ]);
    return ok({
      cards,
      registrations,
      plans,
      activity,
      alerts: { openReports: stats.openReports, pendingVerifications: stats.pendingVerifications },
    });
  } catch (error) {
    return handleServiceError(error);
  }
}
