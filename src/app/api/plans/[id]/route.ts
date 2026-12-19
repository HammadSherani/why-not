import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** A plan, shaped for the viewer: organizer, matched participant, or anyone else. */
export async function GET(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    return ok(await planService.getForViewer(id, user.id));
  } catch (error) {
    return handlePlanError(error);
  }
}

/** Organizer cancels the plan. */
export async function DELETE(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    await planService.cancel(id, user.id);
    return ok({ cancelled: true });
  } catch (error) {
    return handlePlanError(error);
  }
}
