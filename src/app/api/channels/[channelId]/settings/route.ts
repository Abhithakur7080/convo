import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb, toForumChannel } from "@/lib/localdb";

export const runtime = "nodejs";

const ALLOWED_SECONDS = new Set([0, 86400, 604800, 7776000]);

export async function PATCH(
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
    if (
      channel.type === "dm" &&
      Array.isArray(channel.participants) &&
      !channel.participants.includes(sessionUser.uid)
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = (await request.json()) as { disappearingSeconds?: number };
    const seconds = Number(body.disappearingSeconds ?? 0);
    if (!ALLOWED_SECONDS.has(seconds)) {
      return NextResponse.json(
        { error: "Invalid disappearing duration." },
        { status: 400 }
      );
    }

    const updated = await localDb.setChannelDisappearing(channelId, seconds);
    if (!updated) {
      return NextResponse.json({ error: "Channel not found." }, { status: 404 });
    }

    const payload = toForumChannel(updated);
    eventBus.emit("forum:channel-updated", { channel: payload });
    return NextResponse.json({ channel: payload }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/channels/[channelId]/settings failed:", error);
    return NextResponse.json(
      { error: "Failed to update chat settings." },
      { status: 500 }
    );
  }
}
