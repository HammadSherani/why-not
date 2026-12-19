import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { chatService } from "@/server/services/chat.service";

type Params = { params: Promise<{ id: string }> };

/** Marks everything in this chat as read by the signed-in user. */
export async function POST(_req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;
  try {
    await chatService.markRead(id, user.id);
    return ok({ read: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
