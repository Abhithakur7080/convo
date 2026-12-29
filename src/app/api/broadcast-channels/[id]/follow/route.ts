import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const updated = await localDb.toggleBroadcastFollow(id, sessionUser.uid);
  if (!updated) {
    return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  }

  eventBus.emit("broadcast:updated", { channel: updated });
  return NextResponse.json({ channel: updated }, { status: 200 });
}
