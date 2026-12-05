import { HTTP_STATUS } from "@/constants";
import { ok, parseBody } from "@/server/http";
import { handleAuthError } from "@/server/auth/handle";
import { authService } from "@/server/services/auth.service";
import { signupSchema } from "@/server/validations/auth.schema";

/** Creates an unverified account and emails a SIGNUP code. Next: POST /api/auth/otp/verify. */
export async function POST(req: Request) {
  const { data, response } = await parseBody(req, signupSchema);
  if (response) return response;

  try {
    return ok(await authService.signup(data), HTTP_STATUS.CREATED);
  } catch (error) {
    return handleAuthError(error);
  }
}
