import { ok, parseQuery } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { planService } from "@/server/services/plan.service";
import { myPlansQuerySchema } from "@/server/validations/plan.schema";

/** The signed-in user's plans: ?tab=active|previous */
export async function GET(req: Request) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  const { data, response } = parseQuery(req, myPlansQuerySchema);
  if (response) return response;
  return ok(await planService.listMine(user.id, data.tab));
}
