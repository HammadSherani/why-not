import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { InvalidPhotoError, userService } from "@/server/services/user.service";
import { submitVerificationSchema } from "@/server/validations/user.schema";

/** Submit a selfie (uploaded with kind "selfie") for identity verification -> status PENDING. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, submitVerificationSchema);
  if (response) return response;

  try {
    return ok(await userService.submitVerification(user.id, data.selfie));
  } catch (error) {
    if (error instanceof InvalidPhotoError) {
      return fail(HTTP_STATUS.BAD_REQUEST, error.message, { code: "INVALID_PHOTO" });
    }
    throw error;
  }
}
