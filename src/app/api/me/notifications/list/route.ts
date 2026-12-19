import { ok, parseQuery } from "@/server/http";
import { requireUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { notificationService } from "@/server/services/notification.service";
import { notificationListQuerySchema } from "@/server/validations/notification.schema";

/** Notifications page: 30 at a time, newest first. ?before=<createdAt of the last item> loads more. */
export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;
  const query = parseQuery(req, notificationListQuerySchema);
  if (query.response) return query.response;
  try {
    return ok(await notificationService.list(user.id, query.data.before));
  } catch (error) {
    return handleServiceError(error);
  }
}
