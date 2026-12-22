import { ok, parseBody, parseQuery } from "@/server/http";
import { requireUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { prisma } from "@/lib/prisma";
import { limit, rateRules } from "@/server/rate-limit";
import { pushDeviceSchema } from "@/server/validations/notification.schema";

/**
 * Is this browser still on the push list? The server drops a browser when the push service
 * refuses it (subscription revoked), and the browser then registers again from scratch.
 */
export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;
  const query = parseQuery(req, pushDeviceSchema);
  if (query.response) return query.response;
  const device = await prisma.pushDevice.findFirst({ where: { fid: query.data.fid, userId: user.id }, select: { id: true } });
  return ok({ registered: !!device });
}

/** Turn push on for this browser: stores its Firebase installation ID for the signed-in user. */
export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;

  const limited = await limit([rateRules.pushDevice, user.id]);
  if (limited) return limited;

  const body = await parseBody(req, pushDeviceSchema);
  if (body.response) return body.response;

  try {
    const { fid } = body.data;
    const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;
    const now = new Date();
    // A browser belongs to whoever signed in last: the same FID moves to this user.
    await prisma.pushDevice.upsert({
      where: { fid },
      create: { fid, userId: user.id, userAgent, lastSeenAt: now },
      update: { userId: user.id, userAgent, lastSeenAt: now },
    });
    return ok({ enabled: true });
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Turn push off for this browser (also called on log out). */
export async function DELETE(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;

  const body = await parseBody(req, pushDeviceSchema);
  if (body.response) return body.response;

  try {
    await prisma.pushDevice.deleteMany({ where: { fid: body.data.fid, userId: user.id } });
    return ok({ enabled: false });
  } catch (error) {
    return handleServiceError(error);
  }
}
