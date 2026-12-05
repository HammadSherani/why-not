import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { notificationService } from "@/server/services/notification.service";

/** Header bell: pending join requests, accepted requests, and the unread chat count. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  try {
    return ok(await notificationService.summary(user.id));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** The bell was opened: everything so far counts as seen. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  try {
    await notificationService.markSeen(user.id);
    return ok({ seen: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
