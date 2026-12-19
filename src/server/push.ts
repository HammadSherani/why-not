import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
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

let app: App | null | undefined;

/** Firebase Admin from env, created once. Null when the FIREBASE_* values are not set. */
function firebaseApp(): App | null {
  if (app !== undefined) return app;
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: key } = env;
  if (!projectId || !clientEmail || !key) {
    app = null;
    return app;
  }
  app =
    getApps().find((existing) => existing.name === "push") ??
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey: key.replace(/\\n/g, "\n") }) }, "push");
  return app;
}

export const pushEnabled = () => firebaseApp() !== null;

/**
 * Sends a web push to every browser the user turned notifications on in.
 * Data-only message: the service worker (public/push-sw.js) shows it, so the
 * click opens our link and a focused tab just refreshes its bell instead.
 */
export async function sendPush(userId: string, message: PushMessage) {
  const firebase = firebaseApp();
  if (!firebase) return;

  const devices = await prisma.pushDevice.findMany({ where: { userId }, select: { fid: true } });
  if (devices.length === 0) return;
  const fids = devices.map((device) => device.fid);

  const result = await getMessaging(firebase).sendEachForMulticast({
    fids,
    data: { title: message.title, body: message.body, link: message.link ?? "/notifications", tag: message.tag ?? "" },
    webpush: { headers: { Urgency: "high", TTL: String(60 * 60 * 24) } },
  });

  const stale: string[] = [];
  result.responses.forEach((response, index) => {
    if (response.success || !response.error) return;
    if (STALE_CODES.has(response.error.code)) {
      stale.push(fids[index]);
    } else {
      console.warn("Push send failed", { code: response.error.code, message: response.error.message });
    }
  });
  if (stale.length > 0) await prisma.pushDevice.deleteMany({ where: { fid: { in: stale } } });
}
