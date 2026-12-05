import { HTTP_STATUS } from "@/constants";
import { ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";
import { createPlanSchema } from "@/server/validations/plan.schema";

/** Publish a new plan. Photos must be uploaded first with kind "plan". */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, createPlanSchema);
  if (response) return response;

  try {
    return ok(await planService.create(user.id, data), HTTP_STATUS.CREATED);
  } catch (error) {
    return handlePlanError(error);
  }
}
