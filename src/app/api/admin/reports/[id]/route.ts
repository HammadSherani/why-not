import { ok, parseBody } from "@/server/http";
import { requireAdmin } from "@/server/auth/admin";
import { handleServiceError } from "@/server/errors";
import { adminReportsService } from "@/server/services/admin-reports.service";
import { resolveReportSchema } from "@/server/validations/admin.schema";

type Params = { params: Promise<{ id: string }> };

/** One report with its chat context. */
export async function GET(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    return ok(await adminReportsService.detail(id));
  } catch (error) {
    return handleServiceError(error);
  }
}

/** Close a report. Body: { action: "DISMISS" | "REVIEWED" | "WARN" | "SUSPEND", note? } */
export async function POST(req: Request, { params }: Params) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await parseBody(req, resolveReportSchema);
  if (body.response) return body.response;
  try {
    await adminReportsService.resolve(id, admin.id, body.data);
    return ok({ resolved: true });
  } catch (error) {
    return handleServiceError(error);
  }
}
