import { ok, parseQuery } from "@/server/http";
import { verificationsQuerySchema } from "@/server/validations/admin.schema";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";

/** KYC submissions by status (?status=PENDING|VERIFIED|REJECTED, default PENDING). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, verificationsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminService.listVerifications(query.data.status));
  } catch (error) {
    return handleServiceError(error);
  }
}
