import { HTTP_STATUS } from "@/constants";
import { ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";
import { joinRequestSchema } from "@/server/validations/plan.schema";

type Params = { params: Promise<{ id: string }> };

/** Ask to join a plan (Discover right swipe). Body: { message? } */
export async function POST(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;

  const { data, response } = await parseBody(req, joinRequestSchema);
  if (response) return response;

  try {
    return ok(await planService.requestToJoin(id, user.id, data.message), HTTP_STATUS.CREATED);
  } catch (error) {
    return handlePlanError(error);
  }
}
