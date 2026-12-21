import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminReportsService } from "@/server/services/admin-reports.service";
import { chatMessagesQuerySchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ id: string }> };

/** Read-only transcript; 404 unless the chat was reported. ?before= loads older messages. */
export async function GET(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const query = parseQuery(req, chatMessagesQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminReportsService.chat(id, query.data, admin.id));
  } catch (error) {
    return handleServiceError(error);
  }
}
