import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth/access";
import { limit, rateRules } from "@/server/rate-limit";
import { InvalidPhotoError, KycNotAllowedError, userService } from "@/server/services/user.service";
import { submitVerificationSchema } from "@/server/validations/user.schema";

/** The signed-in user's KYC status, with the rejection reason and note when rejected. */
export async function GET() {
  const { user, response } = await requireUser();
  if (response) return response;
  return ok(await userService.verificationStatus(user.id));
}

/** Submit (or resubmit after a rejection) the KYC selfie, uploaded with kind "selfie" -> PENDING. */
export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;

  const limited = await limit([rateRules.kycSubmit, user.id]);
  if (limited) return limited;

  const body = await parseBody(req, submitVerificationSchema);
  if (body.response) return body.response;

  try {
    return ok(await userService.submitVerification(user.id, body.data.selfie, body.data.liveCheck));
  } catch (error) {
    if (error instanceof InvalidPhotoError) {
      return fail(HTTP_STATUS.BAD_REQUEST, error.message, { code: "INVALID_PHOTO" });
    }
    if (error instanceof KycNotAllowedError) {
      return fail(HTTP_STATUS.CONFLICT, error.message, { code: "KYC_NOT_ALLOWED" });
    }
    throw error;
  }
}
