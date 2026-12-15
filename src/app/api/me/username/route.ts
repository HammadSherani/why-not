import { fail, ok, parseQuery, unauthorized } from "@/server/http";
import { HTTP_STATUS } from "@/constants";
import { getCurrentUser } from "@/server/auth/session";
import { limit, rateRules } from "@/server/rate-limit";
import { userService } from "@/server/services/user.service";
import { usernameQuerySchema } from "@/server/validations/user.schema";

/**
 * GET /api/me/username?username=foo -> { available }.
 * For the live check while typing; PATCH /api/me checks again on save.
 * Signed-in only, so it can't be used to list who is registered.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = parseQuery(req, usernameQuerySchema);
  if (response) return response;

  try {
    const limited = await limit([rateRules.usernameCheck, user.id]);
    if (limited) return limited;
    return ok({ available: await userService.isUsernameAvailable(user.id, data.username) });
  } catch (error) {
    console.error(error);
    return fail(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Couldn't check the username. Please try again.");
  }
}
