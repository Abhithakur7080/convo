import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await localDb.deleteBroadcastChannel(id, sessionUser.uid);
  if (!deleted) {
    return NextResponse.json(
      { error: "Channel not found or forbidden." },
      { status: 403 }
    );
  }

  eventBus.emit("broadcast:deleted", { channelId: id });
  return NextResponse.json({ ok: true }, { status: 200 });
}
