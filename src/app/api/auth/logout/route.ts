import { ok } from "@/server/http";
import { deleteSession } from "@/server/auth/session";

export async function POST() {
  await deleteSession();
  return ok({ loggedOut: true });
}
