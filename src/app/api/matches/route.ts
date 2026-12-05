import { ok, unauthorized } from "@/server/http";
import { getCurrentUser } from "@/server/auth/session";
import { handleServiceError } from "@/server/errors";
import { chatService } from "@/server/services/chat.service";

/** The signed-in user's chats (one per accepted plan request), with unread counts. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  try {
    return ok(await chatService.listMatches(user.id));
  } catch (error) {
    return handleServiceError(error);
  }
}
