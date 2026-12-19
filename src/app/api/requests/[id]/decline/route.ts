import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Organizer declines a join request. */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    await planService.declineRequest(id, user.id);
    return ok({ declined: true });
  } catch (error) {
    return handlePlanError(error);
  }
}
