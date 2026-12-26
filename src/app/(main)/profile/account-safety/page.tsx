"use client";

import Image from "next/image";
import { useEffect, useState, type ComponentProps, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff, KeyRound, Loader2, LogOut, ShieldCheck, UserX } from "lucide-react";
import SettingToggleRow from "@/components/ui/SettingToggleRow";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { ListRowsSkeleton } from "@/components/ui/page-skeletons";
import { useMe } from "@/hooks/use-me";
import { useLogOut } from "@/components/layout/HeaderActions";
import { currentPushFid } from "@/lib/push-client";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api-client";
import type { BlockedUser, Me } from "@/types";

const fullName = (user: BlockedUser) => `${user.firstName} ${user.lastName}`.trim();

export default function AccountSafetyPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { me, setMe } = useMe();
  const [isSavingTwoFactor, setIsSavingTwoFactor] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[] | null>(null);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiGet<BlockedUser[]>("/api/blocks").then((result) => {
      if (cancelled) return;
      if (result.success) setBlockedUsers(result.data);
      else {
        setBlockedUsers([]);
        toast.error(errorMessage(result));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const logOut = useLogOut();
  const [isConfirmingLogout, setIsConfirmingLogout] = useState(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false);

  async function handleLogoutEverywhere() {
    setIsLoggingOutAll(true);
    const done = await logOut({ everywhere: true });
    if (!done) {
      setIsLoggingOutAll(false);
      toast.error("Couldn't log you out everywhere. Please try again.");
      return;
    }
    toast.success("Logged out on all devices");
  }

  async function handleUpdatePassword(event: FormEvent) {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill in all password fields");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("Your new password must be different from the current one");
      return;
    }

    setIsUpdatingPassword(true);
    const result = await apiPost("/api/auth/change-password", { currentPassword, newPassword, keepPushFid: currentPushFid() });
    setIsUpdatingPassword(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated. Other devices have been signed out.");
  }

  async function handleTwoFactor(enabled: boolean) {
    if (!me || isSavingTwoFactor) return;
    setIsSavingTwoFactor(true);
    const result = await apiPatch<Me>("/api/me", { twoFactorEnabled: enabled });
    setIsSavingTwoFactor(false);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setMe({ ...me, ...result.data });
    toast.success(enabled ? "Two-factor authentication is on" : "Two-factor authentication is off");
  }

  async function handleUnblock(user: BlockedUser) {
    setUnblockingId(user.id);
    const result = await apiDelete(`/api/blocks/${user.id}`);
    setUnblockingId(null);
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setBlockedUsers((current) => current?.filter((item) => item.id !== user.id) ?? current);
    toast.success(`${fullName(user)} has been unblocked`);
  }

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Account Safety</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Manage your password, security, and blocked users.
      </p>

      <section className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#ff5870]">
          <KeyRound size={15} /> Password
        </h2>

        <form onSubmit={handleUpdatePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-2 block text-sm font-medium">Current Password</span>
            <PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </label>
          <label>
            <span className="mb-2 block text-sm font-medium">New Password</span>
            <PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </label>
          <label>
            <span className="mb-2 block text-sm font-medium">Confirm New Password</span>
            <PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          </label>
          <button
            type="submit"
            disabled={isUpdatingPassword}
            className="disabled:opacity-60 h-11 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90 sm:col-span-2 sm:w-fit sm:px-6"
          >
            Update Password
          </button>
        </form>
      </section>

      <h2 className="mt-8 flex items-center gap-2 text-sm font-semibold text-[#ff5870]">
        <ShieldCheck size={15} /> Security
      </h2>
      <div className="mt-3">
        {me ? (
          <SettingToggleRow
            icon={ShieldCheck}
            title="Two-Factor Authentication"
            description="Add an extra layer of security by requiring a code from your email at login."
            checked={me.twoFactorEnabled}
            onChange={(enabled) => void handleTwoFactor(enabled)}
          />
        ) : (
          <SkeletonRegion label="Loading security settings">
            <Skeleton className="h-[76px] rounded-xl" />
          </SkeletonRegion>
        )}
      </div>
      <div className="mt-3 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#ff5870]/10 text-[#ff5870]">
              <LogOut size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold">Log out of all devices</p>
              <p className="mt-0.5 text-sm text-black/60 dark:text-white/60">
                Signs you out everywhere, including this browser. Use it if you lost a phone or logged in on a shared computer.
              </p>
            </div>
          </div>
          {isConfirmingLogout ? (
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => setIsConfirmingLogout(false)}
                disabled={isLoggingOutAll}
                className="rounded-md border border-black/20 px-4 py-2 text-sm font-semibold hover:bg-black/5 disabled:opacity-60 dark:border-white/25 dark:hover:bg-white/10"
              >
                Keep me in
              </button>
              <button
                type="button"
                onClick={() => void handleLogoutEverywhere()}
                disabled={isLoggingOutAll}
                className="inline-flex items-center gap-2 rounded-md bg-[#e5364f] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {isLoggingOutAll && <Loader2 size={15} className="animate-spin" />}
                Yes, log out everywhere
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingLogout(true)}
              className="shrink-0 rounded-md border border-[#e5364f]/50 px-4 py-2 text-sm font-semibold text-[#e5364f] hover:bg-[#e5364f]/10"
            >
              Log out everywhere
            </button>
          )}
        </div>
      </div>

      <h2 className="mt-8 flex items-center gap-2 text-sm font-semibold text-[#ff5870]">
        <UserX size={15} /> Blocked Users
      </h2>
      <div className="mt-3 space-y-3">
        {blockedUsers === null && (
          <SkeletonRegion label="Loading blocked users">
            <ListRowsSkeleton rows={2} />
          </SkeletonRegion>
        )}
        {blockedUsers?.map((user) => (
          <div
            key={user.id}
            className="flex items-center gap-4 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111]"
          >
            {user.avatar ? (
              <span className="relative size-10 shrink-0 overflow-hidden rounded-full">
                <Image src={user.avatar.url} alt={fullName(user)} fill sizes="40px" className="object-cover" />
              </span>
            ) : (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff9472] to-[#ff5870] font-semibold text-white">
                {user.firstName.charAt(0)}
              </span>
            )}
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{fullName(user)}</p>
            <button
              type="button"
              onClick={() => handleUnblock(user)}
              disabled={unblockingId === user.id}
              className="shrink-0 disabled:opacity-60 rounded-md border border-black/20 px-4 py-2 text-sm font-semibold hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
            >
              Unblock
            </button>
          </div>
        ))}

        {blockedUsers?.length === 0 && (
          <p className="rounded-xl border border-black/10 bg-white p-6 text-center text-sm text-black/60 dark:border-white/10 dark:bg-[#111] dark:text-white/60">
            You haven&apos;t blocked anyone.
          </p>
        )}
      </div>
    </div>
  );
}

/** Password field with a show/hide (eye) toggle. */
function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "className">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className="h-11 w-full rounded-md border border-black/15 bg-white pl-4 pr-11 text-sm outline-none focus:border-[#ff6670] dark:border-white/15 dark:bg-white/[0.03]"
      />
      <button
        type="button"
        onClick={() => setVisible((shown) => !shown)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-black/60 transition-colors hover:text-black focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ff5870] dark:text-white/60 dark:hover:text-white"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
