import { ok, parseQuery } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { clientIp, limit, rateRules } from "@/server/rate-limit";
import { planService } from "@/server/services/plan.service";
import { todayPlansQuerySchema } from "@/server/validations/plan.schema";

/**
 * Today's open plans for the home page's "Featured Plans". Public: guests see them too.
 * Query: from & to (ISO), the viewer's local day.
 */
export async function GET(req: Request) {
  const limited = await limit([rateRules.todayPlansIp, clientIp(req)]);
  if (limited) return limited;

  const { data, response } = parseQuery(req, todayPlansQuerySchema);
  if (response) return response;

  try {
    const viewer = await getCurrentUser();
    return ok(await planService.today(data, viewer?.id ?? null));
  } catch (error) {
    return handleServiceError(error);
  }
}
