import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminLogService } from "@/server/services/admin-log.service";
import { adminActionsQuerySchema } from "@/server/validations/admin.schema";

/** What the admin did: ?q= target or reason, ?group=, ?within= days, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, adminActionsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminLogService.list(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}
