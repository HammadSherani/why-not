import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

/** Requests other people sent to the signed-in user's plans, newest first. */
export async function GET() {
  const { user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  try {
    return ok(await planService.listReceived(user.id));
  } catch (error) {
    return handlePlanError(error);
  }
}
