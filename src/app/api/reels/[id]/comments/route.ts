import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = (await request.json()) as { text?: string };
    const text = body.text?.trim() ?? "";

    if (!text) {
      return NextResponse.json(
        { error: "Comment text is required." },
        { status: 400 }
      );
    }

    const reel = await localDb.addReelComment(id, {
      authorId: sessionUser.uid,
      authorName: sessionUser.displayName,
      authorPhoto: sessionUser.photoURL,
      text,
    });

    if (!reel) {
      return NextResponse.json({ error: "Reel not found." }, { status: 404 });
    }

    eventBus.emit("reel:updated", { reel });
    return NextResponse.json({ reel }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reels/[id]/comments failed:", error);
    return NextResponse.json(
      { error: "Failed to post comment." },
      { status: 500 }
    );
  }
}
