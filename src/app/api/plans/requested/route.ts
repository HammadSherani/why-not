import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

/** Plans the signed-in user asked to join, with the state of each request. */
export async function GET() {
  const { user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  try {
    return ok(await planService.listRequested(user.id));
  } catch (error) {
    return handlePlanError(error);
  }
}
