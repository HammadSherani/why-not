import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handlePlanError } from "@/server/plans/handle";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Organizer accepts a join request -> { match }. Other pending requests are declined. */
export async function POST(_req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;

  try {
    return ok({ match: await planService.acceptRequest(id, user.id) });
  } catch (error) {
    return handlePlanError(error);
  }
}
