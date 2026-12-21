import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody, unauthorized } from "@/server/http";
import { deleteSession, getCurrentUser } from "@/server/auth/session";
import { BirthDateLockedError, InvalidPhotoError, UsernameTakenError, userService } from "@/server/services/user.service";
import { updateUserSchema } from "@/server/validations/user.schema";

/** The signed-in user, with profile stats. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok(await userService.getMe(user.id));
}

/** Update profile, photos and settings. Send only the fields that change. */
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { data, response } = await parseBody(req, updateUserSchema);
  if (response) return response;

  try {
    return ok(await userService.update(user.id, data));
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return fail(HTTP_STATUS.CONFLICT, error.message, { code: "USERNAME_TAKEN", issues: { username: [error.message] } });
    }
    if (error instanceof BirthDateLockedError) {
      return fail(HTTP_STATUS.CONFLICT, error.message, { code: "BIRTH_DATE_LOCKED", issues: { birthDate: [error.message] } });
    }
    if (error instanceof InvalidPhotoError) {
      return fail(HTTP_STATUS.BAD_REQUEST, error.message, { code: "INVALID_PHOTO" });
    }
    throw error;
  }
}

/** Delete the account: personal data and photos are wiped and the session ends. */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  await userService.deleteAccount(user.id);
  await deleteSession();
  return ok({ deleted: true });
}
