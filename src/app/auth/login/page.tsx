"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { clearMeCache } from "@/hooks/use-me";
import { apiPost, errorMessage, otpSentTimers, safeNext, saveAuthFlow } from "@/lib/api-client";

type LoginResult =
  | { twoFactorRequired: true; email: string }
  | { twoFactorRequired: false; user: { profileCompleted: boolean } };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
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
      toast.error(errorMessage(result));
      return;
    }

    if (result.data.twoFactorRequired) {
      saveAuthFlow({ email: result.data.email, purpose: "TWO_FACTOR", remember, next, ...otpSentTimers() });
      router.push("/auth/otp");
      return;
    }

    clearMeCache();
    // Users who stopped half-way through profile setup continue where they left off.
    router.replace(result.data.user.profileCompleted ? next : "/auth/profile-setup");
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
                <span className="text-base font-bold text-[#4285f4]">G</span>
                Google
              </button>
              <button
                type="button"
                onClick={() => toast("Apple sign-in coming soon")}
                className="flex h-9 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm text-white transition-colors hover:bg-white/10"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  
                </span>
                Apple
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
