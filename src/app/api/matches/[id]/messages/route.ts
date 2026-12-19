import { HTTP_STATUS } from "@/constants";
import { ok, parseBody, parseQuery } from "@/server/http";
import { requireVerifiedUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { limit, rateRules } from "@/server/rate-limit";
import { chatService } from "@/server/services/chat.service";
import { messagesQuerySchema, sendMessageSchema } from "@/server/validations/chat.schema";

type Params = { params: Promise<{ id: string }> };

/** Messages, oldest first. `?after=` for polling, `?before=` for older history. */
export async function GET(req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  const { data, response } = parseQuery(req, messagesQuerySchema);
  if (response) return response;

  try {
    return ok(await chatService.listMessages(id, user.id, data));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Body: { kind: "TEXT", text } or { kind: "PLAN", planId } */
export async function POST(req: Request, { params }: Params) {
  const { user: user, response: denied } = await requireVerifiedUser();
  if (denied) return denied;
  const { id } = await params;

  const { data, response } = await parseBody(req, sendMessageSchema);
  if (response) return response;

  const limited = await limit([rateRules.messages, user.id]);
  if (limited) return limited;

  try {
    return ok(await chatService.sendMessage(id, user.id, data), HTTP_STATUS.CREATED);
  } catch (error) {
    return handleServiceError(error);
  }
}
