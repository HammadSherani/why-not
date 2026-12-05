import { ok, parseBody, unauthorized } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { getCurrentUser } from "@/server/auth/session";
import { authService } from "@/server/services/auth.service";
import { changePasswordSchema } from "@/server/validations/auth.schema";

/** Account-safety page: change password; other devices are signed out. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, changePasswordSchema);
  if (response) return response;

  try {
    await authService.changePassword(user, data.currentPassword, data.newPassword);
    return ok({ changed: true });
  } catch (error) {
    return handleAuthError(error);
  }
}
