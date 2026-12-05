import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminService } from "@/server/services/admin.service";
import { resolveReportSchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ id: string }> };

/** Close a report. Body: { action: "DISMISS" | "REVIEWED" | "SUSPEND", note? } */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await parseBody(req, resolveReportSchema);
  if (body.response) return body.response;
  try {
    await adminService.resolveReport(id, admin.id, body.data);
    return ok({ resolved: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
