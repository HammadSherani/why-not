import { ok } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { chatService } from "@/server/services/chat.service";

/** The signed-in user's chats (one per accepted plan request), with unread counts. */
export async function GET() {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  try {
    return ok(await chatService.listMatches(user.id));
  } catch (error) {
    return handleServiceError(error);
  }
}
