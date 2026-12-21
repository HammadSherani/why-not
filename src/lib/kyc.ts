import { birthDateError } from "@/lib/profile-validation";

/** Identity verification (KYC): shared by the user screens, the admin review and the server. */

export const KYC_REJECT_REASONS = [
  { value: "BLURRY", label: "Photo is blurry or too dark" },
  { value: "FACE_NOT_VISIBLE", label: "Face is not fully visible" },
  { value: "NOT_MATCHING", label: "Selfie doesn't match your profile photos" },
  { value: "NOT_LIVE", label: "Not a live selfie (screenshot or photo of a photo)" },
  { value: "OTHER", label: "Other" },
] as const;

export type KycRejectReason = (typeof KYC_REJECT_REASONS)[number]["value"];
export const KYC_REJECT_VALUES = KYC_REJECT_REASONS.map((reason) => reason.value) as [KycRejectReason, ...KycRejectReason[]];
export const KYC_NOTE_MAX = 300;

export const kycReasonLabel = (value: string | null | undefined) =>
  KYC_REJECT_REASONS.find((reason) => reason.value === value)?.label ?? "Verification was not approved";

/**
 * Where a signed-in user is in sign-up. The server computes it (src/server/auth/access.ts);
 * the client only uses it to pick where to go next.
 *   PROFILE  – the setup wizard isn't finished (basic info, photos)
 *   KYC      – no selfie submitted yet
 *   PENDING  – selfie waiting for the admin
 *   REJECTED – selfie rejected; the user must resubmit
 *   DONE     – verified: full access
 *   ADMIN    – the admin (no onboarding, goes to /admin)
 */
export type OnboardingStep = "PROFILE" | "KYC" | "PENDING" | "REJECTED" | "DONE" | "ADMIN";

export interface ProfileProgressFields {
  firstName?: string | null;
  lastName?: string | null;
  gender?: string | null;
  birthDate?: string | Date | null;
  username?: string | null;
  location?: string | null;
  avatar?: unknown;
  interests?: readonly string[] | null;
}

/** True once Step 1 (tell us about yourself) has all required fields saved. */
export function isProfileBasicsComplete(user: ProfileProgressFields) {
  return Boolean(
    user.firstName?.trim() &&
      user.lastName?.trim() &&
      user.gender &&
      !birthDateError(user.birthDate) &&
      user.username?.trim() &&
      user.location?.trim() &&
      user.interests &&
      user.interests.length > 0
  );
}

/** True once Steps 1 and 2 (basics + main photo) are saved and the user is ready for KYC. */
export function isProfileReadyForKyc(user: ProfileProgressFields) {
  return isProfileBasicsComplete(user) && Boolean(user.avatar);
}

export const VERIFICATION_PATH = "/verification";

/** The page a user at `step` belongs on. `next` is used only once they have full access. */
export function pathForStep(step: OnboardingStep, next = "/discover") {
  switch (step) {
    case "ADMIN":
      return "/admin";
    case "PROFILE":
      return "/auth/profile-setup";
    case "KYC":
      return "/auth/profile-setup/verify-identity";
    case "PENDING":
    case "REJECTED":
      // Waiting users stay on the landing page, which shows their status and links to /verification.
      return "/";
    default:
      return next;
  }
}
