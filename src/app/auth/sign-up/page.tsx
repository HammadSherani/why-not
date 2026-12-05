"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { User, Mail, Phone, Lock } from "lucide-react";
import InputField from "@/components/ui/InputField";
import { apiPost, errorMessage, saveAuthFlow } from "@/lib/api-client";

export default function SignupCard() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? "") || undefined,
      password: String(form.get("password") ?? ""),
    };

    setIsSubmitting(true);
    const result = await apiPost<{ email: string }>("/api/auth/signup", body);
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }

    saveAuthFlow({ email: result.data.email, purpose: "SIGNUP" });
    toast.success("We've sent a code to your email");
    router.push("/auth/otp");
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden rounded-3xl">
      {/* Background image */}
      <Image
        src="/assets/sign-up.jpeg"
        alt="Background"
        fill
        priority
        className="object-cover"
      />

      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Card wrapper - positioned right on desktop, centered on mobile */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 md:justify-end md:pr-24">
        <div className="h-[550px] w-full max-w-sm rounded-2xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-xl shadow-2xl">
          {/* Logo */}
          <div className="mb-3 flex justify-center">
            <div className="flex items-center gap-2">
              <Image
                src="/assets/logo.png"
                alt="WhyNot"
                width={112}
                height={72}
                className="h-auto w-20"
              />
            </div>
          </div>

          {/* Heading */}
          <h1 className="text-center text-2xl font-semibold text-white">
            Create an Account
          </h1>
          <p className="mt-1 text-center text-sm text-white/75">
            Create your account to control your dashboard and menu
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-2">
            <InputField icon={<User size={16} />} placeholder="First name" name="firstName" autoComplete="given-name" required />
            <InputField icon={<User size={16} />} placeholder="Last name" name="lastName" autoComplete="family-name" required />
            <InputField icon={<Mail size={16} />} placeholder="Email" type="email" name="email" autoComplete="email" required />
            <InputField icon={<Phone size={16} />} placeholder="Mobile Number" type="tel" name="phone" autoComplete="tel" />
            <InputField
              icon={<Lock size={16} />}
              placeholder="Password (8+ chars, letters & numbers)"
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={8}
              required
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 block w-full rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {isSubmitting ? "Creating account..." : "Sign Up"}
            </button>
          </form>

          {/* Footer */}
          <p className="mt-3 text-center text-sm text-white/70">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-semibold text-white underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

