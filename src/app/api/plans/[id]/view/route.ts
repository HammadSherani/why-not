import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Counts a details view (shown to the organizer as "Views"). */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  await planService.recordView(id, user.id);
  return ok({ recorded: true });
}
