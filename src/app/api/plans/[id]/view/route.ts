import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Counts the viewer seeing this plan, once per person (shown to the organizer and admin as "Views"). */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  await planService.recordView(id, user.id);
  return ok({ recorded: true });
}
