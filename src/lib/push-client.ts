
import { apiPost, apiRequest } from "@/lib/api-client";

/**
 * Browser side of web push (Firebase Cloud Messaging).
 * Everything is a no-op until the NEXT_PUBLIC_FIREBASE_* values are filled in .env.
 * NEXT_PUBLIC values are inlined at build time, so each one is read by its full name.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? "";

const SW_URL = "/push-sw.js";
const FID_KEY = "whynot:push-fid";
const SYNCED_KEY = "whynot:push-synced";
export const PUSH_EVENT = "whynot:push";

export type PushStatus = "unconfigured" | "unsupported" | "denied" | "off" | "on";

const isConfigured = () => Boolean(config.apiKey && config.projectId && config.messagingSenderId && config.appId && vapidKey);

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
  const [{ getApps, initializeApp }, { getMessaging, register }, { getInstallations, getId }] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
    import("firebase/installations"),
  ]);
  const app = getApps().find((existing) => existing.name === "whynot") ?? initializeApp(config, "whynot");
  const serviceWorkerRegistration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  await navigator.serviceWorker.ready;

  await register(getMessaging(app), { vapidKey, serviceWorkerRegistration });
  const fid = await getId(getInstallations(app));

  const result = await apiPost("/api/me/push", { fid });
  if (!result.success) throw new Error(result.error);
  localStorage.setItem(FID_KEY, fid);
  sessionStorage.setItem(SYNCED_KEY, "1");
}

/** Asks for permission (must run from a click) and turns push on. Returns the new status. */
export async function enablePush(): Promise<PushStatus> {
  if (!isConfigured()) return "unconfigured";
  if (!(await browserSupportsPush())) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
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
    if (sessionStorage.getItem(SYNCED_KEY)) return;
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
  await apiRequest("DELETE", "/api/me/push", { fid }).catch(() => undefined);
}

/** Calls `onPush` when the service worker receives a push while this tab is open. */
export function onPushMessage(onPush: () => void) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return () => {};
  const handler = (event: MessageEvent) => {
    if ((event.data as { type?: string } | null)?.type === PUSH_EVENT) onPush();
  };
  navigator.serviceWorker.addEventListener("message", handler);
  return () => navigator.serviceWorker.removeEventListener("message", handler);
}
