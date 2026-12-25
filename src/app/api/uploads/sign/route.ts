import { z } from "zod";
import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { onboardingStep } from "@/server/auth/access";
import { limit, rateRules } from "@/server/rate-limit";
import { CloudinaryNotConfiguredError, createUploadSignature } from "@/server/cloudinary";

const signSchema = z.object({ kind: z.enum(["profile", "selfie", "plan"]) });

/**
 * Returns a short-lived signature; the browser then POSTs the file straight to Cloudinary
 * with these params, and sends the resulting { url, publicId } back to our API.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, signSchema);
  if (response) return response;

  // Profile photos and selfies are needed during sign-up; plan photos only once verified. The admin
  // can't create plans, so gets no plan photo uploads either.
  const step = onboardingStep(user);
  if (data.kind === "plan" && step === "ADMIN") {
    return fail(HTTP_STATUS.FORBIDDEN, "Admins can't create plans.", { code: "ADMIN_NOT_ALLOWED" });
  }
  if (data.kind === "plan" && step !== "DONE") {
    return fail(HTTP_STATUS.FORBIDDEN, "Please complete your identity verification first.", { code: "KYC_REQUIRED" });
  }
  if (data.kind === "selfie" && (step === "PENDING" || step === "DONE")) {
    return fail(HTTP_STATUS.CONFLICT, "Your verification has already been submitted.", { code: "KYC_ALREADY_SUBMITTED" });
  }

  const limited = await limit([rateRules.uploadSign, user.id]);
  if (limited) return limited;

  try {
    return ok(createUploadSignature(user.id, data.kind));
  } catch (error) {
    if (error instanceof CloudinaryNotConfiguredError) {
      return fail(HTTP_STATUS.SERVICE_UNAVAILABLE, error.message, { code: "UPLOADS_NOT_CONFIGURED" });
    }
    throw error;
  }
}
