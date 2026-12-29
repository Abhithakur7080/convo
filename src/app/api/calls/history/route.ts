import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs = await localDb.listCallLogs(sessionUser.uid);
  return NextResponse.json({ callLogs: logs }, { status: 200 });
}

export async function DELETE() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await localDb.clearCallLogsForUser(sessionUser.uid);
  return NextResponse.json({ ok: true }, { status: 200 });
}
