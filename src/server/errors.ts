import { HTTP_STATUS } from "@/constants";
import { fail } from "@/server/http";

/** An expected failure with an HTTP status and a stable code for the client. */
export class ServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

/** Maps ServiceError to an API response; anything else becomes a logged 500. */
export function handleServiceError(error: unknown) {
  if (error instanceof ServiceError) return fail(error.status, error.message, { code: error.code });
  console.error(error);
  return fail(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.");
}

export const isObjectId = (id: string) => /^[a-f\d]{24}$/i.test(id);
