import { ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { usersQuerySchema } from "@/server/validations/admin.schema";

/** Users table: ?q= search, ?status= tab, ?page= (20 per page). */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, usersQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminService.searchUsers(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}
