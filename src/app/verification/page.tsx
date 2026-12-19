import type { Metadata } from "next";
import { redirect } from "next/navigation";
import VerificationStatusView from "@/components/verification/VerificationStatusView";
import { pathForStep } from "@/lib/kyc";
import { onboardingStep } from "@/server/auth/access";
import { getCurrentUser, signedOutPath } from "@/server/auth/session";
import { userService } from "@/server/services/user.service";

export const metadata: Metadata = { title: "Verification · WhyNot?" };

/** KYC status: pending review, rejected (with the reason and a resubmit form) or approved. */
export default async function VerificationPage() {
  const user = await getCurrentUser();
  if (!user) redirect(await signedOutPath());
  const step = onboardingStep(user);
  // Nothing submitted yet: that's the wizard's job.
  if (step === "ADMIN" || step === "PROFILE" || step === "KYC") redirect(pathForStep(step));

  const initial = await userService.verificationStatus(user.id);
  return (
    <VerificationStatusView
      firstName={user.firstName}
      initial={{
        ...initial,
        submittedAt: initial.submittedAt?.toISOString() ?? null,
        reviewedAt: initial.reviewedAt?.toISOString() ?? null,
      }}
    />
  );
}
