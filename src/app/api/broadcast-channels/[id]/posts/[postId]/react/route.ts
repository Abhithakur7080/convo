import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; postId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, postId } = await context.params;
    const body = (await request.json()) as { emoji?: string };
    const emoji = body.emoji?.trim() ?? "";
    if (!emoji || emoji.length > 8) {
      return NextResponse.json({ error: "Invalid emoji." }, { status: 400 });
    }

    const updated = await localDb.toggleBroadcastPostReaction(
      id,
      postId,
      sessionUser.uid,
      emoji
    );
    if (!updated) {
      return NextResponse.json(
        { error: "Channel or post not found." },
        { status: 404 }
      );
    }

    eventBus.emit("broadcast:updated", { channel: updated });
    return NextResponse.json({ channel: updated }, { status: 200 });
  } catch (error) {
    console.error(
      "PATCH /api/broadcast-channels/[id]/posts/[postId]/react failed:",
      error
    );
    return NextResponse.json(
      { error: "Failed to react to post." },
      { status: 500 }
    );
  }
}
