import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { limit, rateRules } from "@/server/rate-limit";
import { planService } from "@/server/services/plan.service";
import { joinRequestSchema } from "@/server/validations/plan.schema";

type Params = { params: Promise<{ id: string }> };

/** Ask to join a plan (Discover right swipe). Body: { message? } */
export async function POST(req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  const { data, response } = await parseBody(req, joinRequestSchema);
  if (response) return response;
  const limited = await limit([rateRules.joinRequest, user.id]);
  if (limited) return limited;

  try {
    return ok(await planService.requestToJoin(id, user.id, data.message), HTTP_STATUS.CREATED);
  } catch (error) {
    return handlePlanError(error);
  }
}

/** Take back a request the organizer hasn't answered yet. */
export async function DELETE(_req: Request, { params }: Params) {
  const { user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    await planService.withdrawRequest(id, user.id);
    return ok({ withdrawn: true });
  } catch (error) {
    return handlePlanError(error);
  }
}
