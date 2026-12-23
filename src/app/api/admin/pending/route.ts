import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminReportsService } from "@/server/services/admin-reports.service";

/** What waits for the admin (KYC selfies, open reports): polled by the admin bell and sidebar badges. */
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return ok(await adminReportsService.pendingCounts());
  } catch (error) {
    return handleServiceError(error);
  }
}
