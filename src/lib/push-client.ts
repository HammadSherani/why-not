
import { apiPost, apiRequest } from "@/lib/api-client";
import { firebaseWebConfig as config } from "@/config/firebase-web";

/** Browser side of web push (Firebase Cloud Messaging). Uses Firebase's default web push key. */
const SW_URL = "/push-sw.js";
const FID_KEY = "whynot:push-fid";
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

/** Registers this browser with FCM and stores its installation ID for the signed-in user. */
async function registerDevice() {
  const [{ getApps, initializeApp }, { getMessaging, onRegistered, register }] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  const app = getApps().find((existing) => existing.name === "whynot") ?? initializeApp(config, "whynot");
  const messaging = getMessaging(app);
  const serviceWorkerRegistration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  await navigator.serviceWorker.ready;

  // Firebase Messaging v13 requires an `onRegistered` handler to be attached before `register()` is called.
  let registeredFid = "";
  const stop = onRegistered(messaging, (fid) => {
    registeredFid = fid;
  });
  try {
    await register(messaging, { serviceWorkerRegistration });
  } finally {
    stop();
  }
  if (!registeredFid) {
    throw new Error("Could not register this browser for push notifications");
  }

  const result = await apiPost("/api/me/push", { fid: registeredFid });
  if (!result.success) throw new Error(result.error);
  localStorage.setItem(FID_KEY, registeredFid);
  sessionStorage.setItem(SYNCED_KEY, "1");
  notifyStatusChange();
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
  await registerDevice();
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
    await registerDevice();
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
