import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { verificationDecisionSchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ userId: string }> };

/** Body: { decision: "APPROVE" } or { decision: "REJECT", reason, note? } */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { userId } = await params;
  const body = await parseBody(req, verificationDecisionSchema);
  if (body.response) return body.response;
  try {
    await adminService.decideVerification(userId, admin.id, body.data);
    return ok({ decided: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
