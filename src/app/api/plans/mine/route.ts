import { ok, parseQuery, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { planService } from "@/server/services/plan.service";
import { myPlansQuerySchema } from "@/server/validations/plan.schema";

/** The signed-in user's plans: ?tab=active|previous */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = parseQuery(req, myPlansQuerySchema);
  if (response) return response;
  return ok(await planService.listMine(user.id, data.tab));
}
