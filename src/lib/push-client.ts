
import { apiGet, apiPost, apiRequest } from "@/lib/api-client";
import { firebaseWebConfig as config } from "@/config/firebase";

/** Browser side of web push (Firebase Cloud Messaging). Uses Firebase's default web push key. */
const SW_URL = "/push-sw.js";
const FID_KEY = "whynot:push-fid";

/** This browser's push ID, if push is on here. */
export function currentPushFid(): string | undefined {
  try {
    return localStorage.getItem(FID_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
const SYNCED_KEY = "whynot:push-synced";
export const PUSH_EVENT = "whynot:push";
export const PUSH_STATUS_EVENT = "whynot:push-status";

export type PushStatus = "unconfigured" | "unsupported" | "denied" | "off" | "on";

export interface PushPayload {
  title?: string;
  body?: string;
  link?: string;
  tag?: string;
}

const isConfigured = () => Boolean(config.apiKey && config.projectId && config.messagingSenderId && config.appId);

function notifyStatusChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PUSH_STATUS_EVENT));
}

async function browserSupportsPush() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) return false;
  const { isSupported } = await import("firebase/messaging");
  return isSupported();
}

export async function pushStatus(): Promise<PushStatus> {
  if (!isConfigured()) return "unconfigured";
  if (!(await browserSupportsPush())) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  return localStorage.getItem(FID_KEY) ? "on" : "off";
}

async function loadMessaging() {
  const [{ getApps, initializeApp }, messagingSdk] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
  const app = getApps().find((existing) => existing.name === "whynot") ?? initializeApp(config, "whynot");
  return { sdk: messagingSdk, messaging: messagingSdk.getMessaging(app) };
}

/**
 * Forgets this browser's push registration everywhere: at Firebase, in Firebase's local cache, and
 * the browser's push subscription. Firebase alone would keep reusing a dead subscription (after a
 * permission reset or cleared site data) and every push to it would be refused.
 */
async function resetRegistration() {
  const { sdk, messaging } = await loadMessaging();
  const serviceWorkerRegistration = await navigator.serviceWorker.getRegistration(SW_URL);
  if (!serviceWorkerRegistration) return;
  // unregister() needs to know our worker, or Firebase would install its own default one.
  (messaging as unknown as { swRegistration?: ServiceWorkerRegistration }).swRegistration = serviceWorkerRegistration;
  await sdk.unregister(messaging).catch((error) => console.warn("Push unregister failed", error));
  const subscription = await serviceWorkerRegistration.pushManager.getSubscription();
  await subscription?.unsubscribe().catch(() => false);
}

let pending: Promise<void> | null = null;

/**
 * Registers this browser with FCM and stores its installation ID for the signed-in user.
 * `fresh`: throw away the old registration first. One at a time: Firebase reports the result
 * through a single handler, so two overlapping calls would lose each other's answer.
 */
function registerDevice(fresh = false): Promise<void> {
  const run = async () => {
    if (fresh) await resetRegistration();
    const { sdk, messaging } = await loadMessaging();
    const serviceWorkerRegistration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
    await navigator.serviceWorker.ready;

    // Firebase Messaging v13 requires an `onRegistered` handler to be attached before `register()` is called.
    let registeredFid = "";
    const stop = sdk.onRegistered(messaging, (fid) => {
      registeredFid = fid;
    });
    try {
      await sdk.register(messaging, { serviceWorkerRegistration });
    } finally {
      stop();
    }
    if (!registeredFid) throw new Error("Could not register this browser for push notifications");

    const result = await apiPost("/api/me/push", { fid: registeredFid });
    if (!result.success) throw new Error(result.error);
    localStorage.setItem(FID_KEY, registeredFid);
    sessionStorage.setItem(SYNCED_KEY, "1");
    notifyStatusChange();
  };
  const next = (pending ?? Promise.resolve()).catch(() => undefined).then(run);
  pending = next;
  return next;
}

/** Asks for permission (must run from a click) and turns push on. Returns the new status. */
export async function enablePush(): Promise<PushStatus> {
  if (!isConfigured()) return "unconfigured";
  if (!(await browserSupportsPush())) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "denied") {
    notifyStatusChange();
    return "denied";
  }
  if (permission !== "granted") return "off";
  await registerDevice(true);
  return "on";
}

/**
 * Once per tab session, re-links an already-allowed browser to whoever is signed in now
 * (e.g. after logging back in). Never asks for permission.
 */
export async function syncPush() {
  try {
    if (sessionStorage.getItem(SYNCED_KEY) && localStorage.getItem(FID_KEY)) return;
    if (!isConfigured() || Notification.permission !== "granted" || !(await browserSupportsPush())) return;
    // A browser the server dropped (its push service refused it) starts over with a new subscription.
    const fid = localStorage.getItem(FID_KEY);
    const known = fid ? await apiGet<{ registered: boolean }>(`/api/me/push?fid=${encodeURIComponent(fid)}`) : null;
    await registerDevice(!!known?.success && !known.data.registered);
  } catch (error) {
    console.warn("Push sync failed", error);
  }
}

/** On log out: this browser stops getting the user's pushes. Runs while the session is still valid. */
export async function detachPush() {
  const fid = typeof window === "undefined" ? null : localStorage.getItem(FID_KEY);
  sessionStorage.removeItem(SYNCED_KEY);
  if (!fid) return;
  localStorage.removeItem(FID_KEY);
  notifyStatusChange();
  await apiRequest("DELETE", "/api/me/push", { fid }).catch(() => undefined);
  await resetRegistration().catch(() => undefined);
}

/** Calls `onPush` when the service worker receives a push while this tab is open. */
export function onPushMessage(onPush: (payload?: PushPayload) => void) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return () => {};
  const handler = (event: MessageEvent) => {
    const data = event.data as { type?: string; payload?: PushPayload } | null;
    if (data?.type === PUSH_EVENT) onPush(data.payload);
  };
  navigator.serviceWorker.addEventListener("message", handler);
  return () => navigator.serviceWorker.removeEventListener("message", handler);
}
