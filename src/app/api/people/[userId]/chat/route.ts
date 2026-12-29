import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb, toForumChannel } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { userId } = await context.params;
    if (userId === sessionUser.uid) {
      return NextResponse.json(
        { error: "Cannot start a direct chat with yourself." },
        { status: 400 }
      );
    }

    const [meDoc, peerDoc] = await Promise.all([
      localDb.findUserById(sessionUser.uid),
      localDb.findUserById(userId),
    ]);

    if (!meDoc || !peerDoc) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const { channel: rawChannel, created } =
      await localDb.getOrCreateDirectChannel(meDoc, peerDoc);
    const channel = toForumChannel(rawChannel);

    if (created) {
      eventBus.emit("forum:channel", { channel });
    }

    return NextResponse.json({ channel }, { status: 200 });
  } catch (error) {
    console.error("POST /api/people/[userId]/chat failed:", error);
    return NextResponse.json(
      { error: "Failed to open direct chat." },
      { status: 500 }
    );
  }
}
