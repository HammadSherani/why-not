"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { clearMeCache } from "@/hooks/use-me";
import { apiPost, errorMessage, otpSentTimers, safeNext, saveAuthFlow } from "@/lib/api-client";
import { pathForStep, type OnboardingStep } from "@/lib/kyc";

type LoginResult =
  | { twoFactorRequired: true; email: string }
  | { twoFactorRequired: false; user: { step: OnboardingStep } };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const initialEmail = searchParams.get("email") ?? "";
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const identifier = String(form.get("identifier") ?? "").trim();
    const remember = form.get("remember") === "on";

    setIsSubmitting(true);
    const result = await apiPost<LoginResult>("/api/auth/login", {
      identifier,
      password: String(form.get("password") ?? ""),
      remember,
    });
    setIsSubmitting(false);

    if (!result.success) {
      // Unverified accounts can't have a username yet, so the identifier is their email.
      if (result.code === "EMAIL_NOT_VERIFIED") {
        saveAuthFlow({ email: identifier.toLowerCase(), purpose: "SIGNUP", remember, next, ...otpSentTimers() });
        toast(result.error);
        router.push("/auth/otp");
        return;
      }
      if (result.code === "ACCOUNT_SUSPENDED") {
        router.push("/account-inactive");
        return;
      }
      toast.error(errorMessage(result));
      return;
    }

    if (result.data.twoFactorRequired) {
      saveAuthFlow({ email: result.data.email, purpose: "TWO_FACTOR", remember, next, ...otpSentTimers() });
      router.push("/auth/otp");
      return;
    }

    clearMeCache();
    const user = result.data.user;
    router.replace(pathForStep(user.step, next));
    router.refresh();
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#111827]">
      <div className="relative min-h-screen w-full overflow-hidden rounded-3xl">
        <Image
          src="/assets/login.jpeg"
          alt="Mountain sunset background"
          fill
          priority
          className="rounded-3xl object-cover"
        />

        <div className="absolute inset-0 bg-black/35" />

        <div className="relative z-10 flex min-h-screen items-center justify-center px-4 md:justify-end md:pr-[6%]">
          <div className="h-[460px] w-full max-w-sm rounded-2xl border border-white/20 bg-white/[0.08] p-6 shadow-2xl backdrop-blur-xl">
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
              Login to your account
            </h1>
            <p className="mt-1 text-center text-sm text-white/75">
              Access your dashboard to manage orders and menu.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <label className="flex h-10 items-center gap-2 rounded-lg border border-white/35 bg-white/[0.03] px-3">
                <Mail size={16} className="shrink-0 text-white/75" />
                <input
                  type="text"
                  name="identifier"
                  defaultValue={initialEmail}
                  autoComplete="username"
                  required
                  placeholder="Email or user name"
                  className="w-full bg-transparent text-sm text-white placeholder-white/60 outline-none"
                />
              </label>

              <label className="flex h-10 items-center gap-2 rounded-lg border border-white/35 bg-white/[0.03] px-3">
                <Lock size={16} className="shrink-0 text-white/75" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                  className="w-full bg-transparent text-sm text-white placeholder-white/60 outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="shrink-0 text-white/75 transition-colors hover:text-white"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </label>

              <div className="flex items-center justify-between text-xs text-white/80">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="remember"
                    className="size-3.5 accent-[#ff6670]"
                  />
                  Remember me
                </label>
                <Link href="/auth/forgot-password" className="font-semibold text-white hover:underline">
                  Forgot Password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 flex h-11 w-full items-center justify-center rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting ? "Logging in..." : "Login"}
              </button>
            </form>

            <p className="mt-3 text-center text-sm text-white/80">
              Don&apos;t have an account?{" "}
              <Link href="/auth/sign-up" className="font-semibold text-white hover:underline">
                Join us today.
              </Link>
            </p>

            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => toast("Google sign-in coming soon")}
                className="flex h-9 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm text-white transition-colors hover:bg-white/10"
              >
                <GoogleIcon />
                Google
              </button>
              <button
                type="button"
                onClick={() => toast("Apple sign-in coming soon")}
                className="flex h-9 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm text-white transition-colors hover:bg-white/10"
              >
                <AppleIcon />
                Apple
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

/** Brand logos as inline SVG: font glyphs (like the Apple logo) only render on Apple devices. */
function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-4 shrink-0">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4 shrink-0">
      <path d="M16.37 12.62c-.02-2.38 1.95-3.53 2.04-3.59-1.11-1.62-2.84-1.85-3.46-1.87-1.47-.15-2.88.87-3.62.87-.75 0-1.9-.85-3.12-.83-1.6.02-3.08.94-3.9 2.37-1.67 2.89-.43 7.16 1.19 9.5.8 1.15 1.74 2.43 2.97 2.39 1.2-.05 1.65-.77 3.09-.77 1.44 0 1.85.77 3.11.75 1.29-.02 2.1-1.16 2.88-2.32.92-1.33 1.29-2.63 1.31-2.69-.03-.01-2.5-.96-2.53-3.81zM14 5.6c.65-.8 1.1-1.9.98-3-.95.04-2.1.64-2.78 1.43-.6.7-1.14 1.83-1 2.9 1.06.08 2.14-.54 2.8-1.33z" />
    </svg>
  );
}
