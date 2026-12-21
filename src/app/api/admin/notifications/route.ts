import { HTTP_STATUS } from "@/constants";
import { ok, parseBody, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { adminAnnouncementSchema, adminNotificationsQuerySchema } from "@/server/validations/admin.schema";

/** Complete system notifications history, paginated and filterable. */
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const query = parseQuery(req, adminNotificationsQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await adminService.listNotifications(query.data));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Sends an announcement to all active users or a KYC segment. */
export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const body = await parseBody(req, adminAnnouncementSchema);
  if (body.response) return body.response;
  try {
    return ok(await adminService.sendAnnouncement(body.data, admin.id), HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}
