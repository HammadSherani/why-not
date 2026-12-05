import { NextResponse } from "next/server";
import { userService } from "@/server/services/user.service";
import type { ApiResponse } from "@/types";

// Users are created through the auth signup flow (password hashing + OTP), not here.
export async function GET() {
  const users = await userService.list();
  return NextResponse.json<ApiResponse<typeof users>>({ success: true, data: users });
}
