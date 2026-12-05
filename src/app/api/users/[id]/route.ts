import { HTTP_STATUS } from "@/constants";
import { fail, ok, parseBody, unauthorized } from "@/server/http";
import { deleteSession, getCurrentUser } from "@/server/auth/session";
import { UsernameTakenError, userService } from "@/server/services/user.service";
import { updateUserSchema } from "@/server/validations/user.schema";

type Params = { params: Promise<{ id: string }> };

const isObjectId = (id: string) => /^[a-f\d]{24}$/i.test(id);
const forbidden = () => fail(HTTP_STATUS.FORBIDDEN, "You can only change your own account", { code: "FORBIDDEN" });

export async function GET(_req: Request, { params }: Params) {
  if (!(await getCurrentUser())) return unauthorized();

  const { id } = await params;
  const user = isObjectId(id) ? await userService.getById(id) : null;
  if (!user) return fail(HTTP_STATUS.NOT_FOUND, "User not found");
  return ok(user);
}

export async function PATCH(req: Request, { params }: Params) {
  const me = await getCurrentUser();
  if (!me) return unauthorized();
  const { id } = await params;
  if (id !== me.id) return forbidden();

  const { data, response } = await parseBody(req, updateUserSchema);
  if (response) return response;

  try {
    return ok(await userService.update(id, data));
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return fail(HTTP_STATUS.CONFLICT, error.message, { code: "USERNAME_TAKEN" });
    }
    throw error;
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const me = await getCurrentUser();
  if (!me) return unauthorized();
  const { id } = await params;
  if (id !== me.id) return forbidden();

  await userService.remove(id);
  await deleteSession();
  return ok({ id });
}
