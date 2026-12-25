import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { onboardingStep } from "@/server/auth/access";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Notifications" };

/** Members' notifications. The admin has their own section in the admin panel. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user && onboardingStep(user) === "ADMIN") redirect("/admin");
  return children;
}
