import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pathForStep } from "@/lib/kyc";
import { onboardingStep } from "@/server/auth/access";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign up" };

/**
 * Someone already signed in is sent on to where they belong. This checks the session against the
 * database (unlike the proxy), so a revoked or expired cookie still gets the form, never a loop.
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect(pathForStep(onboardingStep(user)));
  return children;
}
