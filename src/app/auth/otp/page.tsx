"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import toast from "react-hot-toast";
import { apiPost, clearAuthFlow, errorMessage, readAuthFlow, safeNext, saveAuthFlow } from "@/lib/api-client";

const OTP_LENGTH = 6;

export default function OtpPage() {
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const router = useRouter();

  // The email and purpose come from the previous step (signup, login or forgot password).
  useEffect(() => {
    if (!readAuthFlow()) router.replace("/auth/login");
  }, [router]);

  function updateDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    // Autofill (e.g. the phone's "code from email" suggestion) puts the whole code in one box.
    if (digits.length >= OTP_LENGTH) {
      setOtp(digits.slice(0, OTP_LENGTH).split(""));
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      return;
    }
    const digit = digits.slice(-1);
    const nextOtp = [...otp];
    nextOtp[index] = digit;
    setOtp(nextOtp);

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pastedOtp = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH)
      .split("");
    const nextOtp = Array(OTP_LENGTH).fill("");

    pastedOtp.forEach((digit, index) => {
      nextOtp[index] = digit;
    });

    setOtp(nextOtp);
    inputRefs.current[Math.min(pastedOtp.length, OTP_LENGTH - 1)]?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const flow = readAuthFlow();
    if (!flow) return router.replace("/auth/login");
    if (!otp.every(Boolean)) return;

    setIsSubmitting(true);
    const result = await apiPost<{ resetToken?: string; user?: { profileCompleted: boolean } }>("/api/auth/otp/verify", {
      email: flow.email,
      purpose: flow.purpose,
      code: otp.join(""),
      remember: flow.remember,
    });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      setOtp(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
      return;
    }

    if (flow.purpose === "RESET_PASSWORD") {
      saveAuthFlow({ ...flow, resetToken: result.data.resetToken });
      router.push("/auth/create-password");
      return;
    }

    clearAuthFlow();
    const setupDone = result.data.user?.profileCompleted ?? false;
    router.replace(flow.purpose === "SIGNUP" || !setupDone ? "/auth/profile-setup" : safeNext(flow.next));
    router.refresh();
  }

  async function handleResend() {
    const flow = readAuthFlow();
    if (!flow) return router.replace("/auth/login");

    setOtp(Array(OTP_LENGTH).fill(""));
    const result = await apiPost("/api/auth/otp/send", { email: flow.email, purpose: flow.purpose });
    if (result.success) toast.success("A new code is on its way");
    else toast.error(errorMessage(result));
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#111827]">
      <div className="relative min-h-screen w-full overflow-hidden rounded-3xl">
        <Image
          src="/assets/forgot-screen.jpeg"
          alt="Couple enjoying a city rooftop at night"
          fill
          priority
          sizes="100vw"
          className="rounded-3xl object-cover"
        />

        <div className="absolute inset-0 bg-black/10" />

        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8 md:justify-end md:pr-[5%]">
          <div className="h-[430px] w-full max-w-sm rounded-2xl border border-white/20 bg-black/45 p-6 shadow-2xl backdrop-blur-xs">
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
              Enter the 6-digit code sent to your email
            </p>

            <form onSubmit={handleSubmit} className="mt-7">
              <p className="text-center text-xs text-white/80">Enter Code</p>

              <div className="mt-3 flex justify-center gap-1.5 sm:gap-2">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => {
                      inputRefs.current[index] = element;
                    }}
                    value={digit}
                    onChange={(event) => updateDigit(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onPaste={handlePaste}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    // Room for a whole autofilled code; typing still keeps one digit per box.
                    maxLength={OTP_LENGTH}
                    aria-label={`OTP digit ${index + 1}`}
                    className="size-9 rounded-md border border-white/70 bg-black/15 text-center text-lg text-white outline-none transition focus:border-[#ff6670] focus:ring-1 focus:ring-[#ff6670] sm:size-10"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-7 h-11 w-full rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting ? "Verifying..." : "Verify"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-white/80">
              Didn&apos;t receive OTP?{" "}
              <button
                type="button"
                onClick={handleResend}
                className="font-semibold text-white hover:underline"
              >
                Resend OTP
              </button>
            </p>

          </div>
        </div>
      </div>
    </main>
  );
}
