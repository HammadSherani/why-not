import { ok, parseBody } from "@/server/http";
import { onboardingStep, requireUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { notificationService } from "@/server/services/notification.service";
import { markReadSchema } from "@/server/validations/notification.schema";

/** The bell: newest notifications, unread count, and (for verified users) unread chat messages. Polled. */
export async function GET() {
  const { user, response } = await requireUser();
  if (response) return response;
  try {
    return ok(await notificationService.summary(user.id, onboardingStep(user) === "DONE"));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Mark one notification ({ id }) or all of them ({}) as read. */
export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;
  const body = await parseBody(req, markReadSchema);
  if (body.response) return body.response;
  try {
    await notificationService.markRead(user.id, body.data.id);
    return ok({ read: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
