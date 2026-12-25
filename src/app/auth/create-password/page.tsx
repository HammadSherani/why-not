"use client";

import Image from "next/image";
import AuthHomeLogo from "@/components/auth/AuthHomeLogo";
import Link from "next/link";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useEffect, useState, type FormEvent } from "react";
import { apiPost, clearAuthFlow, errorMessage, readAuthFlow } from "@/lib/api-client";
import { clearMeCache } from "@/hooks/use-me";
import { pathForStep, type OnboardingStep } from "@/lib/kyc";

/** Same rules as the server (auth.schema.ts), so the user hears about them before submitting. */
function passwordError(password: string) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 72) return "Password must be at most 72 characters.";
  if (!/[A-Za-z]/.test(password)) return "Password must contain a letter.";
  if (!/[0-9]/.test(password)) return "Password must contain a number.";
}

export default function CreatePasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  // The reset token is gone or expired: the only way on is to ask for a new code.
  const [mustRestart, setMustRestart] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  // Reached only after verifying a RESET_PASSWORD code, which leaves a reset token in the flow.
  useEffect(() => {
    if (!readAuthFlow()?.resetToken) router.replace("/auth/forgot-password");
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const invalid = passwordError(password);
    if (invalid) {
      setMessage(invalid);
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    const resetToken = readAuthFlow()?.resetToken;
    if (!resetToken) return router.replace("/auth/forgot-password");

    setIsSubmitting(true);
    const result = await apiPost<{ user: { step: OnboardingStep } }>("/api/auth/reset-password", { resetToken, password });
    setIsSubmitting(false);

    if (!result.success) {
      setMessage(errorMessage(result));
      if (result.code === "INVALID_RESET_TOKEN" || result.code === "ACCOUNT_DELETED" || result.code === "ACCOUNT_SUSPENDED") {
        clearAuthFlow();
        setMustRestart(true);
      }
      return;
    }

    // Signed in with the new password: continue where this account is (profile, KYC or the app).
    clearAuthFlow();
    clearMeCache();
    toast.success("Password updated. You're signed in.");
    router.replace(pathForStep(result.data.user.step, "/discover"));
    router.refresh();
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#111827]">
      <div className="relative min-h-screen w-full overflow-hidden md:rounded-3xl">
        <Image
          src="/assets/create-password.jpeg"
          alt="Couple sitting beside a lake at sunset"
          fill
          priority
          sizes="100vw"
          className="object-cover md:rounded-3xl"
        />

        <div className="absolute inset-0 bg-black/10" />
        <AuthHomeLogo />

        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 pt-20 pb-8 md:justify-end md:py-8 md:pr-[5%]">
          <div className="min-h-[430px] w-full max-w-sm rounded-2xl border border-white/20 bg-black/45 p-6 shadow-2xl backdrop-blur-xs">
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
              Create new password
            </h1>
            <p className="mt-2 text-center text-xs text-white/85">
              At least 8 characters, with a letter and a number.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-3">
              <label className="flex h-11 items-center gap-3 rounded-lg border border-white/70 bg-black/15 px-3">
                <Lock size={16} className="shrink-0 text-white/85" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setMessage("");
                  }}
                  placeholder="Password"
                  aria-label="Password"
                  minLength={8}
                  required
                  className="w-full bg-transparent text-sm text-white placeholder-white/70 outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="shrink-0 text-white/80 transition-colors hover:text-white"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </label>

              <label className="flex h-11 items-center gap-3 rounded-lg border border-white/70 bg-black/15 px-3">
                <Lock size={16} className="shrink-0 text-white/85" />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setMessage("");
                  }}
                  placeholder="Confirm Password"
                  aria-label="Confirm Password"
                  minLength={8}
                  required
                  className="w-full bg-transparent text-sm text-white placeholder-white/70 outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  className="shrink-0 text-white/80 transition-colors hover:text-white"
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </label>

              <button
                type="submit"
                disabled={isSubmitting || mustRestart}
                className="disabled:opacity-60 mt-2 h-11 w-full rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {isSubmitting ? "Saving..." : "Continue"}
              </button>
            </form>

            {message && (
              <p className="mt-4 rounded-lg border border-[#ff6670]/60 bg-[#ff5870]/15 px-3 py-2.5 text-center text-xs text-white" role="alert">
                {message}
                {mustRestart && (
                  <>
                    {" "}
                    <Link href="/auth/forgot-password" className="font-semibold underline underline-offset-2">
                      Start again
                    </Link>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
