import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { limit, rateRules } from "@/server/rate-limit";
import { planService } from "@/server/services/plan.service";
import { createPlanSchema } from "@/server/validations/plan.schema";

/** Publish a new plan. Photos must be uploaded first with kind "plan". */
export async function POST(req: Request) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;

  const { data, response } = await parseBody(req, createPlanSchema);
  if (response) return response;
  // After validation, so fixing a form error never uses up the allowance.
  const limited = await limit([rateRules.planCreate, user.id]);
  if (limited) return limited;

  try {
    return ok(await planService.create(user.id, data), HTTP_STATUS.CREATED);
  } catch (error) {
    return handlePlanError(error);
  }
}
