import { ok, unauthorized } from "@/server/http";
import { getCurrentUser, deleteSession } from "@/server/auth/session";
import { authService } from "@/server/services/auth.service";

/** Account-safety page: signs this account out on every device, this one included. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  await authService.logoutEverywhere(user.id);
  await deleteSession();
  return ok({ loggedOut: true });
}
