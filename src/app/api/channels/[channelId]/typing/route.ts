import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ channelId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { channelId } = await context.params;
    const channel = await localDb.findChannelById(channelId);
    if (!channel) {
      return NextResponse.json({ error: "Channel not found." }, { status: 404 });
    }

    const body = (await request.json()) as { isTyping?: boolean };
    eventBus.emit("typing:update", {
      channelId: channel.id,
      userId: sessionUser.uid,
      userName: sessionUser.displayName,
      isTyping: Boolean(body.isTyping),
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("POST /api/channels/[channelId]/typing failed:", error);
    return NextResponse.json(
      { error: "Failed to broadcast typing status." },
      { status: 500 }
    );
  }
}
