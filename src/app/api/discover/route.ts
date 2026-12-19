import { ok, parseQuery } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { planService } from "@/server/services/plan.service";
import { discoverQuerySchema } from "@/server/validations/plan.schema";

/**
 * Swipe feed. Query: categories=DINNER,COFFEE & payment & q & from/to (ISO)
 * & hourFrom/hourTo/tz (local time-of-day window) & limit.
 */
export async function GET(req: Request) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  const { data, response } = parseQuery(req, discoverQuerySchema);
  if (response) return response;
  return ok(await planService.discover(user.id, data));
}
