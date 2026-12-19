import Link from "next/link";
import { ArrowRight, Clock3, ShieldAlert, UserCheck } from "lucide-react";
import { VERIFICATION_PATH, kycReasonLabel, pathForStep } from "@/lib/kyc";

type BannerStatus = "PROFILE" | "KYC" | "PENDING" | "REJECTED";

/**
 * Shown on the landing page to users who haven't completed onboarding/KYC yet: they can't use
 * the app until the admin approves their selfie, so this tells them why and where to go.
 */
export default function VerificationBanner({
  status,
  rejectReason,
}: {
  status: BannerStatus;
  rejectReason?: string | null;
}) {
  const rejected = status === "REJECTED";
  const pending = status === "PENDING";
  const Icon = rejected ? ShieldAlert : pending ? Clock3 : UserCheck;

  const title = rejected
    ? "Your verification wasn't approved"
    : pending
      ? "Your verification is under review"
      : status === "KYC"
        ? "Verify your identity to unlock Why Not?"
        : "Finish your profile and verification";

  const description = rejected
    ? `${kycReasonLabel(rejectReason)}. Submit a new selfie to get full access.`
    : pending
      ? "We're checking your selfie. You'll get full access to plans and chat as soon as it's approved — we'll notify you."
      : status === "KYC"
        ? "Your profile is saved — submit a quick selfie so our team can verify your account and unlock plans and chat."
        : "Complete your profile details, photos, and selfie verification to unlock plans and chat.";

  const href = pending || rejected ? VERIFICATION_PATH : pathForStep(status);
  const cta = rejected ? "Resubmit selfie" : pending ? "View status" : status === "KYC" ? "Verify identity" : "Continue setup";
  const urgent = rejected || status === "KYC" || status === "PROFILE";

  return (
    <div
      role="status"
      className={`animate-fade-up mx-5 flex flex-col gap-3 rounded-2xl border p-4 backdrop-blur-md sm:mx-8 sm:flex-row sm:items-center sm:gap-4 lg:mx-12 xl:mx-20 ${
        rejected ? "border-[#ff5870]/50 bg-[#ff5870]/15" : "border-white/20 bg-white/10"
      }`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
          rejected ? "bg-[#ff5870] text-white" : "bg-white/15 text-white"
        }`}
      >
        <Icon size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-xs text-white/75">{description}</p>
      </div>
      <Link
        href={href}
        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
          urgent ? "bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white" : "border border-white/40 text-white hover:bg-white/10"
        }`}
      >
        {cta}
        <ArrowRight size={13} />
      </Link>
    </div>
  );
}
