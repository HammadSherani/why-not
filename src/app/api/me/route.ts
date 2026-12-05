import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { userService } from "@/server/services/user.service";

/** The signed-in user, or 401. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok(await userService.getMe(user.id));
}
