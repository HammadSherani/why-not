import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { planService } from "@/server/services/plan.service";

/** How many skipped plans could come back (shown as "Show N skipped plans" on an empty feed). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok({ count: await planService.skippedCount(user.id) });
}

/** Bring every skipped plan back into the feed. */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok({ restored: await planService.clearSkips(user.id) });
}
