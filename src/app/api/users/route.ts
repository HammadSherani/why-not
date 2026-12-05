import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { userService } from "@/server/services/user.service";

// Users are created through the auth signup flow (password hashing + OTP), not here.
export async function GET() {
  if (!(await getCurrentUser())) return unauthorized();
  return ok(await userService.list());
}
