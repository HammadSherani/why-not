import type { User } from "@prisma/client";
import { HTTP_STATUS } from "@/constants";
import { isProfileReadyForKyc, type OnboardingStep } from "@/lib/kyc";
import { getCurrentUser, getDeactivatedUser } from "@/server/auth/session";
import { fail, unauthorized } from "@/server/http";

type StepFields = Pick<
  User,
  | "role"
  | "profileCompleted"
  | "verificationStatus"
  | "firstName"
  | "lastName"
  | "gender"
  | "birthDate"
  | "username"
  | "location"
  | "avatar"
  | "interests"
>;

/**
 * Where the user is in sign-up (see OnboardingStep in src/lib/kyc.ts). Read from the database on
 * every request, so an admin's approval or rejection takes effect immediately.
 */
export function onboardingStep(user: StepFields): OnboardingStep {
  if (user.role === "ADMIN") return "ADMIN";
  switch (user.verificationStatus) {
    case "VERIFIED":
      return "DONE";
    case "PENDING":
      return "PENDING";
    case "REJECTED":
      // Missing basics (e.g. no date of birth yet) come first: a new selfie isn't accepted without them.
      return isProfileReadyForKyc(user) ? "REJECTED" : "PROFILE";
    default:
      // Once Steps 1 & 2 (basics + main photo) are saved, send the user straight to Step 3 (KYC)
      // on refresh/login instead of restarting the wizard from Step 1.
      return user.profileCompleted || isProfileReadyForKyc(user) ? "KYC" : "PROFILE";
  }
}

/** 401, or 403 ACCOUNT_INACTIVE when an admin deactivated the signed-in account. */
async function signedOutResponse() {
  if (await getDeactivatedUser()) {
    return fail(HTTP_STATUS.FORBIDDEN, "Your account has been deactivated by the WhyNot? team.", { code: "ACCOUNT_INACTIVE" });
  }
  return unauthorized();
}

/** Any signed-in user (also those still in onboarding). */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) return { response: await signedOutResponse() } as const;
  return { user } as const;
}

/**
 * For every user feature (plans, discover, chat, requests, reports, blocks, profiles): only verified
 * members get through. The admin runs the platform from /admin and gets 403 ADMIN_NOT_ALLOWED: no
 * creating or joining plans, no chats. Others get 403 KYC_REQUIRED with their step.
 */
export async function requireVerifiedUser() {
  const user = await getCurrentUser();
  if (!user) return { response: await signedOutResponse() } as const;
  const step = onboardingStep(user);
  if (step === "ADMIN") {
    return {
      response: fail(
        HTTP_STATUS.FORBIDDEN,
        "Admins manage WhyNot? from the admin panel and can't create, join or chat about plans.",
        { code: "ADMIN_NOT_ALLOWED" }
      ),
    } as const;
  }
  if (step !== "DONE") {
    return {
      response: fail(
        HTTP_STATUS.FORBIDDEN,
        step === "PENDING"
          ? "Your verification is under review. You'll get full access once it's approved."
          : "Please complete your identity verification first.",
        { code: "KYC_REQUIRED" }
      ),
    } as const;
  }
  return { user } as const;
}
