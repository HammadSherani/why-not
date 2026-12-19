"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Clock3, LogOut, PartyPopper, ShieldAlert } from "lucide-react";
import { Suspense, useCallback, useEffect, useState } from "react";
import KycCapture from "@/components/verification/KycCapture";
import { useLogOut } from "@/components/layout/HeaderActions";
import { apiGet } from "@/lib/api-client";
import { kycReasonLabel } from "@/lib/kyc";
import { onPushMessage } from "@/lib/push-client";
import type { VerificationState } from "@/types";

/** While waiting, check for the admin's decision this often (only while the tab is visible). */
const POLL_MS = 30_000;

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

export default function VerificationStatusView(props: { firstName: string; initial: VerificationState }) {
  return (
    <Suspense>
      <StatusView {...props} />
    </Suspense>
  );
}

function StatusView({ firstName, initial }: { firstName: string; initial: VerificationState }) {
  const router = useRouter();
  const logOut = useLogOut();
  const justSubmitted = useSearchParams().get("submitted") === "1";
  const [state, setState] = useState(initial);
  const [resubmitting, setResubmitting] = useState(false);

  const refresh = useCallback(async () => {
    const result = await apiGet<VerificationState>("/api/me/verification");
    if (result.success) setState(result.data);
  }, []);

  // No sockets on Vercel: poll for the decision while it's pending.
  useEffect(() => {
    if (state.status !== "PENDING") return;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    const stopPush = onPushMessage(() => void refresh());
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      stopPush();
    };
  }, [state.status, refresh]);

  return (
    <main className="min-h-screen bg-[#f4f4f5] text-[#202020]">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/assets/logo-black.png" alt="WhyNot" width={64} height={41} className="h-auto w-12" />
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/" className="rounded-full px-4 py-2 text-xs font-medium text-[#444] hover:bg-black/5">
            Home
          </Link>
          <button
            type="button"
            onClick={() => void logOut()}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2 text-xs font-medium text-[#444] hover:bg-black/5"
          >
            <LogOut size={13} /> Log out
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
        {state.status === "PENDING" && (
          <section className="animate-fade-up rounded-2xl bg-white p-6 shadow-sm sm:p-9">
            <StatusIcon tone="waiting" />
            <h1 className="mt-5 text-center text-xl font-semibold sm:text-2xl">
              {justSubmitted ? `Thanks, ${firstName}!` : "Verification under review"}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-center text-sm text-[#666]">
              Our team is checking your selfie. You&apos;ll get full access to plans and chat as soon as it&apos;s
              approved — we&apos;ll send you a notification and an email.
            </p>
            <Timeline submittedAt={state.submittedAt} />
            <div className="mt-7 flex justify-center">
              <Link
                href="/"
                className="rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90"
              >
                Back to home
              </Link>
            </div>
          </section>
        )}

        {state.status === "REJECTED" && (
          <section className="animate-fade-up rounded-2xl bg-white p-6 shadow-sm sm:p-9">
            <StatusIcon tone="rejected" />
            <h1 className="mt-5 text-center text-xl font-semibold sm:text-2xl">Your verification wasn&apos;t approved</h1>
            <p className="mx-auto mt-2 max-w-md text-center text-sm text-[#666]">
              No worries — fix the issue below and submit a new selfie. Most people get approved on the second try.
            </p>

            <div className="mx-auto mt-6 max-w-xl rounded-xl border border-[#ff5870]/30 bg-[#fff4f2] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#ff5870]">Reason</p>
              <p className="mt-1 text-sm font-medium">{kycReasonLabel(state.rejectReason)}</p>
              {state.rejectNote && (
                <>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#ff5870]">Note from our team</p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-[#444]">{state.rejectNote}</p>
                </>
              )}
              {state.reviewedAt && <p className="mt-3 text-[11px] text-[#888]">Reviewed {formatDate(state.reviewedAt)}</p>}
            </div>

            {resubmitting ? (
              <div className="mt-7">
                <KycCapture
                  submitLabel="Resubmit For Verification"
                  draftKey="resubmit"
                  onSubmitted={() => {
                    setResubmitting(false);
                    setState({ status: "PENDING", submittedAt: new Date().toISOString(), reviewedAt: null, rejectReason: null, rejectNote: null });
                    router.refresh();
                  }}
                />
              </div>
            ) : (
              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  onClick={() => setResubmitting(true)}
                  className="rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Take a new selfie
                </button>
              </div>
            )}
          </section>
        )}

        {state.status === "VERIFIED" && (
          <section className="animate-fade-up rounded-2xl bg-white p-6 text-center shadow-sm sm:p-9">
            <StatusIcon tone="approved" />
            <h1 className="mt-5 text-xl font-semibold sm:text-2xl">You&apos;re verified, {firstName}!</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#666]">
              Welcome to Why Not?. Browse real plans near you, or post your own.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/discover"
                className="rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90"
              >
                Find your plan
              </Link>
              <Link
                href="/plan/create-my-plan"
                className="rounded-full border border-black/15 px-6 py-2.5 text-xs font-semibold text-[#444] hover:bg-black/5"
              >
                Create a plan
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function StatusIcon({ tone }: { tone: "waiting" | "rejected" | "approved" }) {
  const Icon = tone === "waiting" ? Clock3 : tone === "rejected" ? ShieldAlert : PartyPopper;
  return (
    <span
      className={`mx-auto flex size-16 items-center justify-center rounded-full ${
        tone === "rejected" ? "bg-[#fff0ee] text-[#ff5870]" : tone === "approved" ? "bg-[#e9f9ef] text-[#1f9d55]" : "bg-[#fff4e5] text-[#f59e0b]"
      }`}
    >
      <Icon size={28} />
    </span>
  );
}

function Timeline({ submittedAt }: { submittedAt: string | null }) {
  const steps = [
    { label: "Selfie submitted", detail: formatDate(submittedAt), state: "done" },
    { label: "Under review", detail: "Usually within 24 hours", state: "current" },
    { label: "Full access", detail: "Plans, matches and chat", state: "next" },
  ] as const;
  return (
    <ol className="mx-auto mt-7 grid max-w-xl gap-3 sm:grid-cols-3">
      {steps.map((step) => (
        <li
          key={step.label}
          className={`rounded-xl border p-3 ${step.state === "current" ? "border-[#ff5870]/40 bg-[#fff4f2]" : "border-black/10"}`}
        >
          <span
            className={`flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${
              step.state === "done"
                ? "bg-[#1f9d55] text-white"
                : step.state === "current"
                  ? "bg-[#ff5870] text-white"
                  : "bg-black/10 text-black/50"
            }`}
          >
            {step.state === "done" ? <Check size={13} /> : step.state === "current" ? <Clock3 size={12} /> : "3"}
          </span>
          <p className="mt-2 text-xs font-semibold">{step.label}</p>
          <p className="mt-0.5 text-[11px] text-[#888]">{step.detail}</p>
        </li>
      ))}
    </ol>
  );
}
