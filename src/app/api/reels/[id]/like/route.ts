import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const reel = await localDb.toggleReelLike(id, sessionUser.uid);
    if (!reel) {
      return NextResponse.json({ error: "Reel not found." }, { status: 404 });
    }

    eventBus.emit("reel:updated", { reel });
    return NextResponse.json({ reel }, { status: 200 });
  } catch (error) {
    console.error("POST /api/reels/[id]/like failed:", error);
    return NextResponse.json(
      { error: "Failed to update like." },
      { status: 500 }
    );
  }
}
