import { z } from "zod";
import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { CloudinaryNotConfiguredError, createUploadSignature } from "@/server/cloudinary";

const signSchema = z.object({ kind: z.enum(["profile", "selfie", "plan"]) });

/**
 * Returns a short-lived signature; the browser then POSTs the file straight to Cloudinary
 * with these params, and sends the resulting { url, publicId } back to our API.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, signSchema);
  if (response) return response;

  try {
    return ok(createUploadSignature(user.id, data.kind));
  } catch (error) {
    if (error instanceof CloudinaryNotConfiguredError) {
      return fail(HTTP_STATUS.SERVICE_UNAVAILABLE, error.message, { code: "UPLOADS_NOT_CONFIGURED" });
    }
    throw error;
  }
}
