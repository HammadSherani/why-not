import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VERIFICATION_PATH } from "@/lib/kyc";
import { onboardingStep } from "@/server/auth/access";
import { getCurrentUser, signedOutPath } from "@/server/auth/session";

export const metadata: Metadata = { title: "Set up your profile" };

/** The setup wizard (profile → photos → selfie) is only for users who haven't submitted KYC yet. */
export default async function ProfileSetupLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(await signedOutPath());
  const step = onboardingStep(user);
  if (step === "ADMIN") redirect("/admin");
  if (step === "DONE") redirect("/discover");
  if (step === "PENDING" || step === "REJECTED") redirect(VERIFICATION_PATH);
  return children;
}
