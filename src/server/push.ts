import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { after } from "next/server";
import { env } from "@/config/env";
import { prisma } from "@/lib/prisma";

export interface PushMessage {
  title: string;
  body: string;
  link?: string;
  /** Same tag replaces an older notification on the device instead of stacking. */
  tag?: string;
}

/** Device IDs Firebase says are gone for good; their rows are deleted. */
const STALE_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/installation-id-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);
/** The browser's own push service refused: its subscription was revoked (permission reset, site data cleared). */
const isRevoked = (message: string) => /THIRD_PARTY_PERMISSION_DENIED|UNREGISTERED|NOT_FOUND/.test(message);

/** How many of the user's browsers Firebase accepted the push for. */
export interface PushResult {
  devices: number;
  sent: number;
}

let app: App | null | undefined;

/** Firebase Admin from env, created once. Null when the FIREBASE_* values are not set. */
function firebaseApp(): App | null {
  if (app !== undefined) return app;
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: key } = env;
  if (!projectId || !clientEmail || !key) {
    if (process.env.NODE_ENV === "production") {
      console.warn("Push is off: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY is not set");
    }
    app = null;
    return app;
  }
  app =
    getApps().find((existing) => existing.name === "push") ??
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey: key.replace(/\\n/g, "\n") }) }, "push");
  return app;
}

export const pushEnabled = () => firebaseApp() !== null;

/** Pushes to the user's browsers if their settings allow it. `setting` is the extra toggle for this kind of alert. */
async function pushIfWanted(userId: string, message: PushMessage, setting?: "newMatches" | "chatMessages") {
  if (!pushEnabled()) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { notifications: true } });
  const settings = user?.notifications;
  if (!settings?.push || (setting && !settings[setting])) return;
  await sendPush(userId, message);
}

/** Runs the push after the response is sent, so a slow push never delays the action. */
export function schedulePush(userId: string, message: PushMessage, setting?: "newMatches" | "chatMessages") {
  const task = () =>
    pushIfWanted(userId, message, setting).catch((error) => console.error("Could not send push", error));
  try {
    after(task);
  } catch {
    void task(); // outside a request (scripts): just send it
  }
}

/**
 * Sends a web push to every browser the user turned notifications on in.
 * Data-only message: the service worker (public/push-sw.js) shows it, so the
 * click opens our link and open tabs refresh their bell.
 */
export async function sendPush(userId: string, message: PushMessage): Promise<PushResult> {
  const firebase = firebaseApp();
  if (!firebase) return { devices: 0, sent: 0 };

  const devices = await prisma.pushDevice.findMany({ where: { userId }, select: { fid: true } });
  if (devices.length === 0) return { devices: 0, sent: 0 };
  const fids = devices.map((device) => device.fid);

  const result = await getMessaging(firebase).sendEachForMulticast({
    fids,
    data: { title: message.title, body: message.body, link: message.link ?? "/notifications", tag: message.tag ?? "" },
    webpush: { headers: { Urgency: "high", TTL: String(60 * 60 * 24) } },
  });

  const stale: string[] = [];
  result.responses.forEach((response, index) => {
    if (response.success || !response.error) return;
    if (STALE_CODES.has(response.error.code) || isRevoked(response.error.message)) {
      stale.push(fids[index]);
    } else {
      console.warn("Push send failed", { code: response.error.code, message: response.error.message });
    }
  });
  if (stale.length > 0) await prisma.pushDevice.deleteMany({ where: { fid: { in: stale } } });
  return { devices: fids.length, sent: result.successCount };
}
