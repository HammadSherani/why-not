import { HTTP_STATUS } from "@/constants";
import { fail } from "@/server/http";
import { PlanError } from "@/server/services/plan.service";

/** Maps PlanError to an API response; anything else becomes a logged 500. */
export function handlePlanError(error: unknown) {
  if (error instanceof PlanError) return fail(error.status, error.message, { code: error.code });
  console.error(error);
  return fail(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.");
}
