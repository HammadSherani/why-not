"use client";

import Image from "next/image";
import AuthHomeLogo from "@/components/auth/AuthHomeLogo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import toast from "react-hot-toast";
import { OTP } from "@/constants";
import {
  apiPost,
  clearAuthFlow,
  errorMessage,
  otpSentTimers,
  readAuthFlow,
  safeNext,
  saveAuthFlow,
  type AuthFlow,
  type OtpFlowPurpose,
} from "@/lib/api-client";
import { clearMeCache } from "@/hooks/use-me";
import { cn } from "@/lib/utils";
import { pathForStep, type OnboardingStep } from "@/lib/kyc";

const OTP_LENGTH = OTP.LENGTH;
const emptyOtp = () => Array<string>(OTP_LENGTH).fill("");

// Where "Change email" sends the user, per flow.
const backLinks: Record<OtpFlowPurpose, { href: string; label: string }> = {
  SIGNUP: { href: "/auth/sign-up", label: "Change email" },
  RESET_PASSWORD: { href: "/auth/forgot-password", label: "Change email" },
  TWO_FACTOR: { href: "/auth/login", label: "Back to login" },
};

/** "jo***@gmail.com": enough to recognise the address without showing all of it. */
function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  const shown = name.slice(0, name.length > 2 ? 2 : 1);
  return `${shown}${"*".repeat(Math.min(Math.max(name.length - shown.length, 1), 4))}@${domain}`;
}

/** 125 -> "2:05" */
function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const secondsUntil = (at: number | undefined, now: number) => (at ? Math.max(0, Math.ceil((at - now) / 1000)) : 0);

export default function OtpPage() {
  const router = useRouter();
  const [flow, setFlow] = useState<AuthFlow | null>(null);
  const [otp, setOtp] = useState<string[]>(emptyOtp);
  const [now, setNow] = useState(() => Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState("");
  const [focusRequest, setFocusRequest] = useState(0);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  // A ref (not state) so a fast double trigger (auto-submit + Enter) can't verify twice.
  const submittingRef = useRef(false);

  // The email and purpose come from the previous step (signup, login or forgot password).
  useEffect(() => {
    const stored = readAuthFlow();
    if (!stored) {
      router.replace("/auth/login");
      return;
    }
    // Flows saved without timers (e.g. a tab opened before this screen had them): assume the code just went out.
    const withTimers = stored.resendAt ? stored : { ...stored, ...otpSentTimers() };
    if (withTimers !== stored) saveAuthFlow(withTimers);
    // sessionStorage only exists in the browser, so the flow can only be read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlow(withTimers);
  }, [router]);

  // Clock for the resend countdown. Times are absolute, so a throttled background tab stays correct.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Focus after the render that re-enables the boxes (they're disabled while verifying).
  useEffect(() => {
    if (focusRequest) inputRefs.current[0]?.focus();
  }, [focusRequest]);

  const resendIn = secondsUntil(flow?.resendAt, now);
  const complete = otp.every(Boolean);

  function updateFlow(patch: Partial<AuthFlow>) {
    if (!flow) return;
    const next = { ...flow, ...patch };
    saveAuthFlow(next);
    setFlow(next);
    setNow(Date.now());
  }

  function resetInputs() {
    setOtp(emptyOtp());
    setFocusRequest((count) => count + 1);
  }

  async function verify(code: string) {
    if (!flow || submittingRef.current) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    setError("");
    const result = await apiPost<{
      resetToken?: string;
      user?: { step: OnboardingStep };
    }>("/api/auth/otp/verify", {
      email: flow.email,
      purpose: flow.purpose,
      code,
      remember: flow.remember,
    });
    submittingRef.current = false;
    setIsSubmitting(false);

    if (!result.success) {
      setError(errorMessage(result));
      resetInputs();
      return;
    }

    if (flow.purpose === "RESET_PASSWORD") {
      saveAuthFlow({ ...flow, resetToken: result.data.resetToken });
      router.push("/auth/create-password");
      return;
    }

    clearAuthFlow();
    clearMeCache();
    const user = result.data.user;
    const destination = user ? pathForStep(user.step, safeNext(flow.next)) : "/auth/profile-setup";
    router.replace(destination);
    router.refresh();
  }

  /** Sets the digits and verifies straight away once every box is filled. */
  function applyOtp(nextOtp: string[]) {
    setOtp(nextOtp);
    setError("");
    if (nextOtp.every(Boolean)) void verify(nextOtp.join(""));
  }

  function updateDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    // Autofill (e.g. the phone's "code from email" suggestion) puts the whole code in one box.
    if (digits.length >= OTP_LENGTH) {
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      applyOtp(digits.slice(0, OTP_LENGTH).split(""));
      return;
    }
    const digit = digits.slice(-1);
    const nextOtp = [...otp];
    nextOtp[index] = digit;

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    applyOtp(nextOtp);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH).split("");
    if (!pasted.length) return;

    const nextOtp = emptyOtp();
    pasted.forEach((digit, index) => {
      nextOtp[index] = digit;
    });
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    applyOtp(nextOtp);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (complete) void verify(otp.join(""));
  }

  async function handleResend() {
    if (!flow || resendIn > 0 || isResending) return;

    setIsResending(true);
    const result = await apiPost("/api/auth/otp/send", { email: flow.email, purpose: flow.purpose });
    setIsResending(false);

    if (result.success) {
      // The server invalidates the old code, so both countdowns restart.
      updateFlow(otpSentTimers());
      setError("");
      resetInputs();
      toast.success("A new code is on its way");
      return;
    }

    // The server is the authority on cooldowns: line our countdown up with its answer.
    if (result.retryAfterSeconds) updateFlow({ resendAt: Date.now() + result.retryAfterSeconds * 1000 });
    toast.error(errorMessage(result));
  }

  const back = flow ? backLinks[flow.purpose] : null;

  return (
    <main className="min-h-screen overflow-hidden bg-[#111827]">
      <div className="relative min-h-screen w-full overflow-hidden md:rounded-3xl">
        <Image
          src="/assets/forgot-screen.jpeg"
          alt="Couple enjoying a city rooftop at night"
          fill
          priority
          sizes="100vw"
          className="object-cover md:rounded-3xl"
        />

        <div className="absolute inset-0 bg-black/10" />
        <AuthHomeLogo />

        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 pt-20 pb-8 md:justify-end md:py-8 md:pr-[5%]">
          <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-black/45 p-6 shadow-2xl backdrop-blur-xs">
            <div className="mb-3 flex justify-center">
              <Image
                src="/assets/logo.png"
                alt="WhyNot"
                width={112}
                height={72}
                className="h-auto w-20"
              />
            </div>

            <h1 className="text-center text-2xl font-semibold text-white">
              Email OTP
            </h1>
            <p className="mt-2 text-center text-xs text-white/85">
              Enter the {OTP_LENGTH}-digit code sent to{" "}
              {flow ? <span className="font-semibold text-white">{maskEmail(flow.email)}</span> : "your email"}
            </p>
            {back && (
              <p className="mt-1 text-center text-xs">
                <Link href={back.href} className="text-white/70 underline-offset-2 hover:text-white hover:underline">
                  {back.label}
                </Link>
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-6">
              <div
                role="group"
                aria-label="Verification code"
                className="flex justify-center gap-1.5 sm:gap-2"
              >
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => {
                      inputRefs.current[index] = element;
                    }}
                    value={digit}
                    onChange={(event) => updateDigit(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onFocus={(event) => event.target.select()}
                    onPaste={handlePaste}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoFocus={index === 0}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    // Room for a whole autofilled code; typing still keeps one digit per box.
                    maxLength={OTP_LENGTH}
                    disabled={isSubmitting}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    aria-invalid={error ? true : undefined}
                    className={cn(
                      "size-9 rounded-md border bg-black/15 text-center text-lg text-white outline-none transition focus:border-[#ff6670] focus:ring-1 focus:ring-[#ff6670] disabled:opacity-50 sm:size-10",
                      error ? "border-[#ff6670]" : "border-white/70"
                    )}
                  />
                ))}
              </div>

              {error && (
                <p role="alert" className="mt-3 text-center text-xs text-[#ff8a92]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !complete}
                className="mt-4 h-11 w-full rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Verifying..." : "Verify"}
              </button>
            </form>

            {/* Resend with cooldown */}
            <div className="mt-5 text-center text-xs text-white/80">
              Didn&apos;t receive the code?{" "}
              {resendIn > 0 ? (
                <span className="text-white/60">
                  Resend in <span className="font-semibold tabular-nums text-white/80">{formatCountdown(resendIn)}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={!flow || isResending}
                  className="font-semibold text-white hover:underline disabled:opacity-60"
                >
                  {isResending ? "Sending..." : "Resend code"}
                </button>
              )}
              <p className="mt-1 text-[11px] text-white/60">Check your spam folder too.</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
