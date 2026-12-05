import { HTTP_STATUS } from "@/constants";
import { fail, ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { userService } from "@/server/services/user.service";

type Params = { params: Promise<{ id: string }> };

/** Another user's public profile (404 if blocked either way). Changes to your own account go through /api/me. */
export async function GET(_req: Request, { params }: Params) {
  const viewer = await getCurrentUser();
  if (!viewer) return unauthorized();

  const { id } = await params;
  const user = await userService.getPublicProfile(id, viewer.id);
  if (!user) return fail(HTTP_STATUS.NOT_FOUND, "User not found", { code: "USER_NOT_FOUND" });
  return ok(user);
}
