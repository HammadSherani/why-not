import type { Metadata } from "next";
import Image from "next/image";
import { ShieldOff } from "lucide-react";
import { getDeactivatedUser } from "@/server/auth/session";
import SignOutButton from "./SignOutButton";

export const metadata: Metadata = { title: "Account inactive | WhyNot?" };

/**
 * Shown when an admin has deactivated the account: after signing in, or straight away to a user
 * who was signed in when it happened. The reason is shown only to the account's own session.
 */
export default async function AccountInactivePage() {
  const user = await getDeactivatedUser();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-5 py-16 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-[#ff5870]/15 blur-3xl"
      />
      <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur">
        <Image src="/assets/logo.png" alt="WhyNot?" width={72} height={46} className="mx-auto h-auto w-16" />
        <span className="mx-auto mt-6 flex size-14 items-center justify-center rounded-2xl bg-[#ff5870]/15 text-[#ff5870]">
          <ShieldOff size={26} />
        </span>
        <h1 className="mt-5 text-xl font-semibold">Your account is inactive</h1>
        <p className="mt-2 text-sm text-white/65">
          {user ? `Hi ${user.firstName}, the` : "The"} WhyNot? team has deactivated this account. While it&apos;s inactive you
          can&apos;t use the app, and your plans are hidden from other users.
        </p>
        {user?.suspendedReason && (
          <div className="mt-5 rounded-xl bg-white/[0.06] p-4 text-left text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/45">Reason</p>
            <p className="mt-1 break-words text-white/85">{user.suspendedReason}</p>
          </div>
        )}
        <p className="mt-5 text-xs text-white/45">
          Think this is a mistake? Reply to the email we sent you and our team will take a look.
        </p>
        <SignOutButton signedIn={!!user} />
      </div>
    </main>
  );
}
