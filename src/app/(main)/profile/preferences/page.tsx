"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Bell, CircleCheck, CircleX, Loader2, Mail, MessageCircle, RotateCw, Send, Trash2, TriangleAlert } from "lucide-react";
import SettingToggleRow from "@/components/ui/SettingToggleRow";
import { clearMeCache, useMe } from "@/hooks/use-me";
import { apiDelete, apiPatch, apiPost, errorMessage } from "@/lib/api-client";
import { PUSH_STATUS_EVENT, detachPush, enablePush, onPushMessage, pushStatus, type PushStatus } from "@/lib/push-client";

/** How long to wait for the test push to reach this browser before calling it lost. */
const TEST_WAIT_MS = 15_000;
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import type { NotificationSettings } from "@/types";

const defaultNotifications: NotificationSettings = {
  newMatches: true,
  chatMessages: true,
  push: true,
};

export default function PreferencesPage() {
  const router = useRouter();
  const { me, setMe } = useMe();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [browserPush, setBrowserPush] = useState<PushStatus | null>(null);
  const [isTestingPush, setIsTestingPush] = useState(false);
  /** Where the last test push got to: this browser received it, or it never arrived. */
  const [testResult, setTestResult] = useState<"received" | "missing" | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const notifications = me?.notifications ?? defaultNotifications;
  // The toggles wait for the saved settings (and the browser check) so they never flip after showing.
  const ready = me !== null && browserPush !== null;

  // Escape closes the delete-account dialog, like its Cancel button (not while deleting).
  useEffect(() => {
    if (!isDeleteOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) setIsDeleteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDeleteOpen, isDeleting]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void pushStatus().then((value) => {
        if (active) setBrowserPush(value);
      });
    };
    refresh();
    window.addEventListener(PUSH_STATUS_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PUSH_STATUS_EVENT, refresh);
    };
  }, []);

  /** Saves one toggle immediately; reverts it if the request fails. */
  async function setNotification(key: keyof NotificationSettings, value: boolean) {
    if (!me) return;
    const previous = me;
    setMe({ ...me, notifications: { ...me.notifications, [key]: value } });

    const result = await apiPatch("/api/me", { notifications: { [key]: value } });
    if (!result.success) {
      setMe(previous);
      toast.error(errorMessage(result));
    }
  }

  /**
   * Sends a push and waits for this browser's service worker to report it. That tells apart "it never
   * reached this browser" (fix: reconnect) from "it arrived but the computer hid the popup" (fix: OS
   * or browser notification settings), which look the same to the user.
   */
  async function sendTestPush() {
    setIsTestingPush(true);
    setTestResult(null);
    let stop = () => {};
    const arrived = new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), TEST_WAIT_MS);
      const unsubscribe = onPushMessage((payload) => {
        if (payload?.tag !== "PUSH_TEST") return;
        window.clearTimeout(timer);
        resolve(true);
      });
      stop = () => {
        window.clearTimeout(timer);
        unsubscribe();
      };
    });
    try {
      const res = await apiPost<{ devices: number; sent: number }>("/api/me/push/test");
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setTestResult((await arrived) ? "received" : "missing");
    } finally {
      stop();
      setIsTestingPush(false);
    }
  }

  /** Throws away this browser's push registration and makes a new one. */
  async function reconnectPush() {
    setIsReconnecting(true);
    try {
      const next = await enablePush();
      setBrowserPush(next);
      if (next === "on") {
        setTestResult(null);
        toast.success("This browser is reconnected. Send a test notification again.");
      } else {
        toast.error("Notifications are blocked or not available in this browser.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't reconnect this browser");
    } finally {
      setIsReconnecting(false);
    }
  }

  async function toggleBrowserPush(value: boolean) {
    if (!me) return;
    if (!value) {
      await detachPush();
      setBrowserPush("off");
      await setNotification("push", false);
      return;
    }
    try {
      const next = await enablePush();
      setBrowserPush(next);
      if (next === "denied") {
        toast.error("Notifications are blocked in your browser settings. Allow them and try again.");
        return;
      }
      if (next === "unsupported" || next === "unconfigured") {
        toast.error("Push notifications are not available in this browser or environment.");
        return;
      }
      if (next === "on") {
        await setNotification("push", true);
        toast.success("Push notifications enabled on this browser");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't enable push notifications");
    }
  }

  async function handleDeleteAccount() {
    setIsDeleting(true);
    const result = await apiDelete("/api/me");
    setIsDeleting(false);

    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setIsDeleteOpen(false);
    clearMeCache();
    toast.success("Your account has been deleted");
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="w-full px-6 pb-12 sm:px-10 lg:px-16 xl:px-24">
      <h1 className="text-3xl font-semibold">Preferences &amp; Notifications</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Manage how you receive updates and control your account experience.
      </p>

      <SectionHeading icon={Bell}>What You Get Notified About</SectionHeading>
      <div className="mt-3 space-y-3">
        {ready ? (
          <>
            <SettingToggleRow
              icon={Mail}
              title="New Matches"
              description="Get notified when someone matches with your plan."
              checked={notifications.newMatches}
              onChange={(value) => setNotification("newMatches", value)}
            />
            <SettingToggleRow
              icon={MessageCircle}
              title="Chat Messages"
              description="Receive updates when new messages arrive."
              checked={notifications.chatMessages}
              onChange={(value) => setNotification("chatMessages", value)}
            />
          </>
        ) : (
          <ToggleRowsSkeleton rows={2} label="Loading notification settings" />
        )}
      </div>

      <SectionHeading icon={Bell} className="mt-8">
        Browser Push Notification
      </SectionHeading>
      <div className="mt-3">
        {ready ? (
          <>
            <SettingToggleRow
              icon={Bell}
              title="Enable Push Notifications"
              description={
                browserPush === "denied"
                  ? "Blocked in your browser settings — allow notifications for this site to turn them on."
                  : browserPush === "unsupported"
                    ? "Not supported in this browser context (requires HTTPS or localhost)."
                    : notifications.push && browserPush === "off"
                      ? "Not yet enabled on this browser — toggle on to allow push alerts here."
                      : "Receive instant updates in your browser, even when you're not on WhyNot."
              }
              checked={notifications.push && browserPush === "on"}
              onChange={(value) => void toggleBrowserPush(value)}
            />
            {notifications.push && browserPush === "on" && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-black/60 dark:text-white/60">
                  Not seeing alerts? Send one to this browser to check.
                </p>
                <button
                  type="button"
                  onClick={() => void sendTestPush()}
                  disabled={isTestingPush}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-md border border-black/15 px-4 py-2 text-sm font-semibold text-black/80 hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:text-white/85 dark:hover:bg-white/10"
                >
                  {isTestingPush ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  {isTestingPush ? "Waiting for it…" : "Send test notification"}
                </button>
              </div>
            )}
            {notifications.push && browserPush === "on" && testResult === "received" && (
              <div role="status" className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CircleCheck size={17} aria-hidden />
                  The test reached this browser.
                </p>
                <p className="mt-1.5 text-black/70 dark:text-white/70">
                  If no popup appeared, your computer is hiding it. Check these, then send another test:
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-black/70 dark:text-white/70">
                  <li>Windows: Settings → System → Notifications: notifications on, your browser (Chrome / Edge) on, and Do not disturb off.</li>
                  <li>Mac: System Settings → Notifications → your browser: Allow notifications, and Focus off.</li>
                  <li>Browser: the lock icon next to the address → Notifications → Allow.</li>
                  <li>Missed popups wait in the notification centre (Windows key + N on Windows).</li>
                </ul>
              </div>
            )}
            {notifications.push && browserPush === "on" && testResult === "missing" && (
              <div role="alert" className="mt-3 rounded-xl border border-[#ff5870]/30 bg-[#ff5870]/10 p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold text-[#e0435a] dark:text-[#ff8a92]">
                  <CircleX size={17} aria-hidden />
                  The test didn&apos;t reach this browser.
                </p>
                <p className="mt-1.5 text-black/70 dark:text-white/70">
                  Its push connection has probably gone stale, or another account signed in on this browser since.
                  Reconnect it, then send another test. Private / incognito windows can&apos;t receive push.
                </p>
                <button
                  type="button"
                  onClick={() => void reconnectPush()}
                  disabled={isReconnecting}
                  className="mt-3 inline-flex items-center gap-2 rounded-md bg-[#ff5870] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {isReconnecting ? <Loader2 size={16} className="animate-spin" /> : <RotateCw size={16} />}
                  Reconnect this browser
                </button>
              </div>
            )}
          </>
        ) : (
          <ToggleRowsSkeleton rows={1} label="Loading push settings" />
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-xl border border-[#ff5870]/30 bg-[#ff5870]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-[#ff5870]">
            <TriangleAlert size={18} />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#ff5870]">Danger zone</p>
            <p className="mt-1 text-xs text-black/60 dark:text-white/60">
              Deleting your account is permanent and cannot be undone. All your data, matches, and messages will be
              lost forever.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsDeleteOpen(true)}
          className="flex shrink-0 items-center justify-center gap-2 rounded-md border border-[#ff5870] px-4 py-2.5 text-sm font-semibold text-[#ff5870] hover:bg-[#ff5870]/10"
        >
          <Trash2 size={15} />
          Delete Account
        </button>
      </div>

      {isDeleteOpen && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsDeleteOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#ff5870]/60 bg-white p-6 text-center text-black shadow-2xl dark:bg-[#111] dark:text-white"
          >
            <span className="mx-auto flex size-12 items-center justify-center rounded-full border-2 border-[#ff5870]/50 bg-[#ff5870]/10 text-[#ff5870]">
              <TriangleAlert size={22} />
            </span>
            <h2 id="delete-account-title" className="mt-3 text-lg font-semibold">
              Delete your account?
            </h2>
            <p className="mt-1.5 text-sm text-black/60 dark:text-white/60">
              This is permanent. All your data, matches, and messages will be lost forever.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsDeleteOpen(false)}
                className="h-11 rounded-md border border-black/20 text-sm font-semibold hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeleting}
                className="disabled:opacity-60 h-11 rounded-md bg-[#ff5870] text-sm font-semibold text-white hover:opacity-90"
              >
                Delete Account
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  children,
  className = "",
}: {
  icon: typeof Mail;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`flex items-center gap-2 text-sm font-semibold text-[#ff5870] ${className}`}>
      <Icon size={15} />
      {children}
    </h2>
  );
}

/** Placeholder rows shaped like SettingToggleRow: icon, title and description, then the switch. */
function ToggleRowsSkeleton({ rows, label }: { rows: number; label: string }) {
  return (
    <SkeletonRegion label={label} className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#111]">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
        </div>
      ))}
    </SkeletonRegion>
  );
}
