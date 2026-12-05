import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { chatService } from "@/server/services/chat.service";

type Params = { params: Promise<{ id: string }> };

/** Marks everything in this chat as read by the signed-in user. */
export async function POST(_req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  try {
    await chatService.markRead(id, user.id);
    return ok({ read: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
