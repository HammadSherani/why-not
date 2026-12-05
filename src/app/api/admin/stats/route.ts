import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

/** Counts for the admin dashboard. */
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return ok(await adminService.stats());
  } catch (error) {
    return handleServiceError(error);
  }
}
