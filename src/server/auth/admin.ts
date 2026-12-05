import { HTTP_STATUS } from "@/constants";
import { getCurrentUser } from "@/server/auth/session";
import { fail, unauthorized } from "@/server/http";

/**
 * For /api/admin routes: `{ admin }` for a signed-in admin, otherwise `{ response }` (401 or 403) to return as-is.
 * The role is read from the DB on every request, so removing it takes effect at once.
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) return { response: unauthorized() } as const;
  if (user.role !== "ADMIN") {
    return { response: fail(HTTP_STATUS.FORBIDDEN, "Admins only", { code: "FORBIDDEN" }) } as const;
  }
  return { admin: user } as const;
}
