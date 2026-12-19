import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { trashQuerySchema } from "@/server/validations/admin.schema";

/** Soft-deleted accounts in Trash: ?q= search, ?page= (20 per page), ?sort=. */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, trashQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminService.listTrash(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}
