/**
 * Rules for every image upload (profile photos, plan photos, KYC selfie), shared by the pickers and
 * the upload helper. Cloudinary enforces the formats and the size cap on its side too: the upload
 * signature names them (see createUploadSignature), so a direct upload can't get around them.
 */

/** JPG, PNG and WEBP. HEIC/GIF/SVG are left out: not every browser shows them, and SVG can carry script. */
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** For <input accept>: phones then offer camera or gallery and convert HEIC photos to JPG. */
export const IMAGE_ACCEPT = IMAGE_MIME_TYPES.join(",");
/** What Cloudinary accepts (its format names), signed into every upload. */
export const IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;
const EXTENSIONS = /\.(jpe?g|png|webp)$/i;

/** Smaller than this is a thumbnail or a broken file, not a usable photo. */
export const IMAGE_MIN_BYTES = 10 * 1024;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** Each side must be at least this many pixels, so faces and places are recognisable. */
export const IMAGE_MIN_SIDE = 300;
/** Larger images are scaled down to fit this box when stored (Cloudinary incoming transformation). */
export const IMAGE_MAX_SIDE = 2048;

const mb = (bytes: number) => `${Math.round(bytes / (1024 * 1024))}MB`;

/** Quick checks on the file itself: type, extension and size. */
export function imageFileError(file: File): string | null {
  const typeOk = (IMAGE_MIME_TYPES as readonly string[]).includes(file.type);
  // Some systems leave the type empty; the extension decides then.
  if (!typeOk && !(file.type === "" && EXTENSIONS.test(file.name))) {
    return "Only JPG, PNG or WEBP images are allowed";
  }
  if (file.size < IMAGE_MIN_BYTES) return "This image is too small or damaged. Please choose a clearer photo";
  if (file.size > IMAGE_MAX_BYTES) return `Images must be ${mb(IMAGE_MAX_BYTES)} or smaller`;
  return null;
}

/** Full check: the quick checks, then that it really opens as an image of a usable size. */
export async function checkImageFile(file: File): Promise<string | null> {
  const quick = imageFileError(file);
  if (quick) return quick;
  let width = 0;
  let height = 0;
  try {
    const bitmap = await createImageBitmap(file);
    width = bitmap.width;
    height = bitmap.height;
    bitmap.close();
  } catch {
    // A renamed or damaged file ("photo.jpg" that isn't one) doesn't decode.
    return "This file couldn't be opened as an image. Please choose another photo";
  }
  if (width < IMAGE_MIN_SIDE || height < IMAGE_MIN_SIDE) {
    return `Image is too small (${width}×${height}). Use one at least ${IMAGE_MIN_SIDE}×${IMAGE_MIN_SIDE} pixels`;
  }
  return null;
}

/** "Only JPG, PNG or WEBP, 10KB–5MB, at least 300×300": for helper text under pickers. */
export const IMAGE_RULES_HINT = `JPG, PNG or WEBP · up to ${mb(IMAGE_MAX_BYTES)} · at least ${IMAGE_MIN_SIDE}×${IMAGE_MIN_SIDE}px`;
