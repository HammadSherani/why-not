import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Hide a plan from the viewer's Discover feed (left swipe). */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    await planService.skip(id, user.id);
    return ok({ skipped: true });
  } catch (error) {
    return handlePlanError(error);
  }
}

/** Undo a skip, e.g. from the "Undo" button after swiping left. */
export async function DELETE(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  try {
    await planService.unskip(id, user.id);
    return ok({ skipped: false });
  } catch (error) {
    return handlePlanError(error);
  }
}
