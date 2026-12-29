"use client";

import { BellRing, X } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useMe } from "@/hooks/use-me";
import { PUSH_STATUS_EVENT, enablePush, pushStatus, type PushStatus } from "@/lib/push-client";

const DISMISSED_KEY = "whynot:push-nudge-dismissed";
/** After "Not now", ask again this much later. */
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
/** Don't pop up the moment the page opens. */
const SHOW_AFTER_MS = 4000;

function snoozed() {
  try {
    const at = Number(localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * Asks members whose push is on in their settings, but not yet allowed in this browser, to turn it on.
 * Browsers only show the permission prompt after a click, so this card has the button.
 * Members who switched push off in Preferences are not asked.
 */
export default function PushNudge() {
  const { me } = useMe();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => void pushStatus().then((value) => active && setStatus(value));
    refresh();
    window.addEventListener(PUSH_STATUS_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PUSH_STATUS_EVENT, refresh);
    };
  }, []);

  const wanted = me?.notifications.push === true && status === "off";
  useEffect(() => {
    if (!wanted || snoozed()) return;
    const timer = window.setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [wanted]);

  if (!visible || !wanted) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Private mode: it just shows again next time.
    }
    setVisible(false);
  };

  const turnOn = async () => {
    setBusy(true);
    try {
      const next = await enablePush();
      setStatus(next);
      if (next === "on") {
        toast.success("Notifications are on for this device");
        setVisible(false);
      } else if (next === "denied") {
        toast.error("Notifications are blocked. Allow them in your browser's site settings.");
        setVisible(false);
      } else if (next === "unsupported") {
        toast.error("This browser can't show notifications. On iPhone, add WhyNot? to your Home Screen first.");
        dismiss();
      }
    } catch (error) {
      console.error("Could not enable push notifications", error);
      toast.error("Couldn't turn on notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-labelledby="push-nudge-title"
      className="animate-fade-up fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 rounded-2xl border border-black/10 bg-white p-4 text-black shadow-[0_16px_40px_rgba(0,0,0,0.22)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[360px] dark:border-white/10 dark:bg-[#151515] dark:text-white"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={dismiss}
        className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-full text-black/50 transition-colors hover:bg-black/5 hover:text-black dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <X size={16} />
      </button>
      <div className="flex gap-3 pr-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white">
          <BellRing size={18} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="push-nudge-title" className="text-sm font-semibold">
            Don&apos;t miss a match
          </h2>
          <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
            Turn on notifications to hear about join requests, matches and messages, even when WhyNot? is closed.
          </p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={dismiss}
          className="rounded-full px-4 py-2 text-xs font-semibold text-black/60 transition-colors hover:bg-black/5 hover:text-black dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
        >
          Not now
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void turnOn()}
          className="rounded-full bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#ff5870]/25 transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Turning on…" : "Turn on"}
        </button>
      </div>
    </div>
  );
}
