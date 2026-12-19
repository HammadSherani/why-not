import { ok } from "@/server/http";
import { requireUser } from "@/server/auth/access";
import { handleServiceError } from "@/server/errors";
import { taxonomyService } from "@/server/services/taxonomy.service";

/** All categories in display order. Inactive ones are included (flagged) so older plans keep their label; pickers show active ones only. */
export async function GET() {
  const { response } = await requireUser();
  if (response) return response;
  try {
    return ok(await taxonomyService.list("category"));
  } catch (error) {
    return handleServiceError(error);
  }
}
