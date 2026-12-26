import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { NoSupportInboxError, sendContactMessage } from "@/server/mail/contact";
import { clientIp, limit, rateRules } from "@/server/rate-limit";
import { contactSchema } from "@/server/validations/contact.schema";

/** Public contact form (Contact us, Help, Partners). Emails the team. */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, contactSchema);
  if (response) return response;

  // A filled-in hidden field means a bot: pretend it worked and send nothing.
  if (data.website) return ok({ sent: true });

  const limited = await limit([rateRules.contactIp, clientIp(req)], [rateRules.contactEmail, data.email]);
  if (limited) return limited;

  try {
    const user = await getCurrentUser();
    await sendContactMessage(data, user?.id);
    return ok({ sent: true });
  } catch (error) {
    if (!(error instanceof NoSupportInboxError)) console.error("Contact message failed", error);
    return fail(HTTP_STATUS.SERVICE_UNAVAILABLE, "We couldn't send your message right now. Please try again in a few minutes.", {
      code: "CONTACT_UNAVAILABLE",
    });
  }
}
