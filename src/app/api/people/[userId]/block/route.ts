import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId } = await context.params;
  if (userId === sessionUser.uid) {
    return NextResponse.json(
      { error: "You cannot block yourself." },
      { status: 400 }
    );
  }

  const target = await localDb.findUserById(userId);
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const result = await localDb.toggleBlockUser(sessionUser.uid, userId);
  if (!result) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json(result, { status: 200 });
}
