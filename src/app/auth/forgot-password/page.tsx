"use client";

import Image from "next/image";
import AuthHomeLogo from "@/components/auth/AuthHomeLogo";
import Link from "next/link";
import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { apiPost, errorMessage, otpSentTimers, saveAuthFlow } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [contact, setContact] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Shown in the card (not only a toast) so a deleted or unknown account is clearly explained.
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = contact.trim().toLowerCase();
    if (!email) return;

    setIsSubmitting(true);
    setError(null);
    const result = await apiPost<{ sent: boolean; retryAfterSeconds?: number }>("/api/auth/forgot-password", { email });
    setIsSubmitting(false);

    if (!result.success) {
      setError({ message: errorMessage(result), code: result.code });
      return;
    }

    // A second Continue within the cooldown reuses the code already sent; the server says how long to wait.
    const wait = result.data.retryAfterSeconds;
    saveAuthFlow({ email, purpose: "RESET_PASSWORD", ...(wait ? { resendAt: Date.now() + wait * 1000 } : otpSentTimers()) });
    toast.success(wait ? "We already sent you a code. Check your email." : "We've sent a code to your email");
    router.push("/auth/otp");
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#111827]">
      <div className="relative min-h-screen w-full overflow-hidden md:rounded-3xl">
        <Image
          src="/assets/forgot-screen.jpeg"
          alt="Couple walking through a rainy city street"
          fill
          priority
          sizes="100vw"
          className="object-cover md:rounded-3xl"
        />

        <div className="absolute inset-0 bg-black/10" />
        <AuthHomeLogo />

        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 pt-20 pb-8 md:justify-end md:py-8 md:pr-[5%]">
          <div className="min-h-[430px] w-full max-w-sm rounded-2xl border border-white/20 bg-black/45 p-6 shadow-2xl backdrop-blur-xs">
            <div className="mb-4 flex justify-center">
              <Image
                src="/assets/logo.png"
                alt="WhyNot"
                width={112}
                height={72}
                className="h-auto w-20"
              />
            </div>

            <h1 className="text-center text-3xl font-semibold text-white">
              Forgot Password
            </h1>
            <p className="mt-3 text-center text-sm text-white/85">
              Enter your email and we&apos;ll send you a code to reset your password
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <label
                className={`flex h-14 items-center gap-3 rounded-xl border bg-black/15 px-4 ${error ? "border-[#ff6670]" : "border-white/70"}`}
              >
                <Mail size={18} className="shrink-0 text-white" />
                <input
                  type="email"
                  autoComplete="email"
                  value={contact}
                  onChange={(event) => {
                    setContact(event.target.value);
                    setError(null);
                  }}
                  placeholder="Email"
                  aria-label="Email"
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "forgot-error" : undefined}
                  className="w-full bg-transparent text-sm text-white placeholder-white/75 outline-none"
                />
              </label>

              {error && (
                <div id="forgot-error" role="alert" className="rounded-lg border border-[#ff6670]/60 bg-[#ff5870]/15 px-3 py-2.5 text-xs leading-relaxed text-white">
                  {error.message}
                  {error.code === "NO_ACCOUNT" && (
                    <>
                      {" "}
                      <Link href="/auth/sign-up" className="font-semibold underline underline-offset-2">
                        Sign up
                      </Link>
                    </>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="disabled:opacity-60 h-14 w-full rounded-xl bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {isSubmitting ? "Sending..." : "Continue"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-white/80">
              Remembered it?{" "}
              <Link href="/auth/login" className="font-semibold text-white hover:underline">
                Back to login
              </Link>
            </p>

          </div>
        </div>
      </div>
    </main>
  );
}
