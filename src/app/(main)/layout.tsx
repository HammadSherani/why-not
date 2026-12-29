import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import MatchCelebration from "@/components/plans/MatchCelebration";
import PushNudge from "@/components/layout/PushNudge";
import { pathForStep } from "@/lib/kyc";
import { onboardingStep } from "@/server/auth/access";
import { getCurrentUser, signedOutPath } from "@/server/auth/session";

/**
 * The app itself (discover, plans, chat, profile). Only verified users get in (admins go to /admin): everyone else is
 * sent to their sign-up step, and users waiting on KYC go to the landing page, which shows their
 * status. The APIs enforce the same rule (requireVerifiedUser), so this is not the only guard.
 */
export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(await signedOutPath());
  const step = onboardingStep(user);
  // Admins run the platform from /admin; the user app (profile, KYC, plans, chat) isn't theirs.
  if (step === "ADMIN") redirect("/admin");
  if (step !== "DONE") redirect(pathForStep(step));

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white text-black dark:bg-black dark:text-white">
      <Header />
      {children}
      <MatchCelebration />
      <PushNudge />
    </div>
  );
}
