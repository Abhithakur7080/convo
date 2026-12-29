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
    const body = (await request.json()) as {
      text?: string;
      mediaUrl?: string;
    };

    const text = body.text?.trim() ?? "";
    const mediaUrl = body.mediaUrl?.trim() ?? "";
    if (!text && !mediaUrl) {
      return NextResponse.json(
        { error: "Post text or media is required." },
        { status: 400 }
      );
    }

    const channel = await localDb.findBroadcastChannelById(id);
    if (!channel) {
      return NextResponse.json({ error: "Channel not found." }, { status: 404 });
    }
    if (channel.ownerId !== sessionUser.uid) {
      return NextResponse.json(
        { error: "Only the channel admin can post updates." },
        { status: 403 }
      );
    }

    const updated = await localDb.addBroadcastPost(id, {
      authorId: sessionUser.uid,
      authorName: sessionUser.displayName,
      text,
      mediaUrl,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Failed to publish post." },
        { status: 500 }
      );
    }

    eventBus.emit("broadcast:updated", { channel: updated });
    return NextResponse.json({ channel: updated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/broadcast-channels/[id]/posts failed:", error);
    return NextResponse.json(
      { error: "Failed to publish post." },
      { status: 500 }
    );
  }
}
