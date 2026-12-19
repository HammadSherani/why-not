import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Organizer accepts a join request -> { match }. Other pending requests are declined. */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    return ok({ match: await planService.acceptRequest(id, user.id) });
  } catch (error) {
    return handlePlanError(error);
  }
}
