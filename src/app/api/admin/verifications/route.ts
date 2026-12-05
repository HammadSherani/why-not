import { ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

/** Selfie verifications waiting for review. */
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return ok(await adminService.listVerifications());
  } catch (error) {
    return handleServiceError(error);
  }
}
