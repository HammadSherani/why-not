import { fail, ok } from "@/server/http";
import { requireUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { limit, rateRules } from "@/server/rate-limit";
import { pushEnabled, sendPush } from "@/server/push";

/** Sends a test push to the signed-in user's browsers, so they can check that alerts reach them. */
export async function POST() {
  const { user, response } = await requireUser();
  if (response) return response;

  const limited = await limit([rateRules.pushTest, user.id]);
  if (limited) return limited;

  if (!pushEnabled()) {
    return fail(503, "Push notifications aren't set up on the server yet.", { code: "PUSH_NOT_CONFIGURED" });
  }

  try {
    const result = await sendPush(user.id, {
      title: "WhyNot? test notification",
      body: "Push notifications are working on this browser.",
      link: "/profile/preferences",
      tag: "PUSH_TEST",
    });
    if (result.devices === 0) {
      return fail(409, "No browser is registered for your account. Turn push on above first.", { code: "NO_DEVICE" });
    }
    if (result.sent === 0) {
      return fail(502, "Your browser refused the notification. Turn push off and on again.", { code: "PUSH_REFUSED" });
    }
    return ok(result);
  } catch (error) {
    return handleServiceError(error);
  }
}
