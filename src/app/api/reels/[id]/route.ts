import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const deleted = await localDb.deleteReel(id, sessionUser.uid);
    if (!deleted) {
      return NextResponse.json(
        { error: "Reel not found or forbidden." },
        { status: 404 }
      );
    }

    eventBus.emit("reel:deleted", { reelId: id });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/reels/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete reel." },
      { status: 500 }
    );
  }
}
