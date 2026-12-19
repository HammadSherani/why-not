"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type CSSProperties } from "react";
import SetupSkeleton from "@/components/profile-setup/SetupSkeleton";
import KycCapture from "@/components/verification/KycCapture";
import { useMe } from "@/hooks/use-me";
import { isProfileBasicsComplete, VERIFICATION_PATH } from "@/lib/kyc";

/** Step 3 of sign-up: the KYC selfie. Required — the app opens only after the admin approves it. */
export default function VerifyIdentityPage() {
  const router = useRouter();
  const { me } = useMe();

  const needsBasics = !!me && !isProfileBasicsComplete(me);
  const needsAvatar = !!me && !needsBasics && !me.avatar;

  useEffect(() => {
    if (needsBasics) router.replace("/auth/profile-setup");
    else if (needsAvatar) router.replace("/auth/profile-setup/photos");
  }, [needsBasics, needsAvatar, router]);

  if (!me || needsBasics || needsAvatar) return <SetupSkeleton wide />;

  return (
    <main className="min-h-screen bg-[#d0d0d0] px-3 py-6 sm:px-6 sm:py-10">
      <div className="animate-fade-up mx-auto w-full max-w-5xl rounded-2xl bg-white p-5 shadow-sm sm:p-9">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => router.push("/auth/profile-setup/photos")}
          className="mb-3 flex size-7 items-center justify-center rounded-full bg-[#ff5870] text-white transition-opacity hover:opacity-90"
        >
          <ArrowLeft size={15} />
        </button>

        <div className="flex items-center justify-between text-[11px] font-medium text-[#303030]">
          <span>Step 3</span>
          <span>3 of 3</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dedede]">
          <div
            className="animate-progress h-full w-full rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651]"
            style={{ "--from": "66.667%" } as CSSProperties}
          />
        </div>

        <div className="mt-5">
          <h1 className="text-xl font-semibold text-[#202020] sm:text-2xl">Verify your identity</h1>
          <p className="mt-1 max-w-xl text-xs text-[#666]">
            A quick selfie keeps Why Not? safe and builds trust across the community. Our team reviews it,
            usually within a day — you&apos;ll get full access as soon as it&apos;s approved.
          </p>
        </div>

        <div className="mt-5">
          <KycCapture
            draftKey={`setup-${me.id}`}
            onSubmitted={() => {
              router.replace(`${VERIFICATION_PATH}?submitted=1`);
              router.refresh();
            }}
          />
        </div>
      </div>
    </main>
  );
}
