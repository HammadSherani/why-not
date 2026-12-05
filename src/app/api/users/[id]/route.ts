import { HTTP_STATUS } from "@/constants";
import { fail, ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { userService } from "@/server/services/user.service";

type Params = { params: Promise<{ id: string }> };

const isObjectId = (id: string) => /^[a-f\d]{24}$/i.test(id);

/** Another user's public profile. Changes to your own account go through /api/me. */
export async function GET(_req: Request, { params }: Params) {
  if (!(await getCurrentUser())) return unauthorized();

  const { id } = await params;
  const user = isObjectId(id) ? await userService.getById(id) : null;
  if (!user) return fail(HTTP_STATUS.NOT_FOUND, "User not found");
  return ok(user);
}
