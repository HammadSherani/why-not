import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminReportsService } from "@/server/services/admin-reports.service";
import { adminChatsQuerySchema } from "@/server/validations/admin.schema";

/** Chats attached to a report: ?status=ALL|OPEN, ?q=, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, adminChatsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminReportsService.listChats(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}
