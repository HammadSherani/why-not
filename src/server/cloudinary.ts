import { createHash } from "crypto";
import { IMAGE_FORMATS, IMAGE_MAX_SIDE } from "@/lib/image-validation";
import { env } from "@/config/env";

/**
 * Minimal Cloudinary integration without the SDK:
 * the browser uploads directly with a short-lived signature from us,
 * and we only store `{ url, publicId }`.
 */

export type UploadKind = "profile" | "selfie" | "plan";

export class CloudinaryNotConfiguredError extends Error {
  constructor() {
    super("Image uploads are not configured yet");
  }
}

function config() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = env;
  if (!cloudName || !apiKey || !apiSecret) throw new CloudinaryNotConfiguredError();
  return { cloudName, apiKey, apiSecret };
}

/** Cloudinary signature: sha1 of the alphabetically sorted params + API secret. */
function sign(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

/** Every user's images live under their own folder, so a publicId proves ownership. */
export function userFolder(userId: string, kind: UploadKind) {
  return `whynot/users/${userId}/${kind}`;
}

/** Selfies are only for verification, so they are stored as private (not publicly viewable). */
const deliveryType = (kind: UploadKind) => (kind === "selfie" ? "private" : "upload");

/**
 * Parameters the browser sends to Cloudinary's upload endpoint along with the file. They are signed,
 * so the browser can't change them: Cloudinary itself rejects other formats, and scales anything
 * larger than IMAGE_MAX_SIDE down before storing it.
 */
export function createUploadSignature(userId: string, kind: UploadKind) {
  const { cloudName, apiKey, apiSecret } = config();
  const params = {
    folder: userFolder(userId, kind),
    timestamp: Math.floor(Date.now() / 1000),
    type: deliveryType(kind),
    allowed_formats: IMAGE_FORMATS.join(","),
    transformation: `c_limit,w_${IMAGE_MAX_SIDE},h_${IMAGE_MAX_SIDE}`,
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    apiKey,
    params,
    signature: sign(params, apiSecret),
  };
}

/**
 * True if the image was uploaded by this user through our signed flow:
 * it must be in their folder and served from our Cloudinary account.
 */
export function isOwnImage(photo: { url: string; publicId: string }, userId: string, kind: UploadKind) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return false;
  const urlPrefix = `https://res.cloudinary.com/${cloudName}/image/${deliveryType(kind)}/`;
  return (
    photo.publicId.startsWith(`${userFolder(userId, kind)}/`) &&
    photo.url.startsWith(urlPrefix) &&
    photo.url.includes(photo.publicId)
  );
}

/** Deletes images from Cloudinary. Best effort: failures are logged, never thrown. */
export async function destroyImages(publicIds: string[], kind: UploadKind = "profile") {
  if (publicIds.length === 0) return;
  let cfg: ReturnType<typeof config>;
  try {
    cfg = config();
  } catch {
    return;
  }

  await Promise.all(
    publicIds.map(async (publicId) => {
      const params = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000), type: deliveryType(kind) };
      const body = new URLSearchParams({
        ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])),
        api_key: cfg.apiKey,
        signature: sign(params, cfg.apiSecret),
      });
      try {
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/destroy`, {
          method: "POST",
          body,
        });
        if (!res.ok) console.warn(`Cloudinary destroy ${publicId} failed: ${res.status}`);
      } catch (error) {
        console.warn(`Cloudinary destroy ${publicId} failed`, error);
      }
    })
  );
}
