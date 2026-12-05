import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { planService } from "@/server/services/plan.service";

type Params = { params: Promise<{ id: string }> };

/** Counts a details view (shown to the organizer as "Views"). */
export async function POST(_req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;

  await planService.recordView(id, user.id);
  return ok({ recorded: true });
}
