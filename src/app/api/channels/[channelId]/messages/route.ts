import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { formatTimeLabel, localDb, toChatMessage } from "@/lib/localdb";

import type { MessageReplyPreview } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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

    const docs = await localDb.listMessages(channelId);
    return NextResponse.json(
      { messages: docs.map((doc) => toChatMessage(doc)) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/channels/[channelId]/messages failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch messages." },
      { status: 500 }
    );
  }
}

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

    const body = (await request.json()) as {
      text?: string;
      img?: string;
      imgIv?: string;
      imgMime?: string;
      encrypted?: boolean;
      alg?: "AES-256-GCM";
      iv?: string;
      ciphertext?: string;
      keyFingerprint?: string;
      replyTo?: MessageReplyPreview | null;
      forwarded?: boolean;
      time?: string;
    };

    const encrypted = Boolean(body.encrypted);
    const ciphertext = body.ciphertext?.trim() ?? "";
    const iv = body.iv?.trim() ?? "";
    const text = encrypted ? "" : body.text?.trim() ?? "";
    const img = body.img?.trim() ?? "";
    const imgIv = body.imgIv?.trim() ?? "";
    const imgMime = body.imgMime?.trim() ?? "";
    const time = body.time?.trim() || formatTimeLabel();

    if (encrypted) {
      if (!ciphertext && !img) {
        return NextResponse.json(
          { error: "Encrypted ciphertext or image is required." },
          { status: 400 }
        );
      }
      if (ciphertext && !iv) {
        return NextResponse.json(
          { error: "Encryption IV is required for encrypted text." },
          { status: 400 }
        );
      }
    } else if (!text && !img) {
      return NextResponse.json(
        { error: "Message text or image is required." },
        { status: 400 }
      );
    }

    // Sender identity always comes strictly from the verified session.
    const { message: created, channel: updatedChannel, lastMessagePreview } =
      await localDb.createMessage({
        channelId: channel.id,
        senderId: sessionUser.uid,
        senderName: sessionUser.displayName,
        userImg: sessionUser.photoURL,
        text: text.slice(0, 2000),
        img,
        imgIv,
        imgMime,
        encrypted,
        alg: encrypted ? "AES-256-GCM" : "",
        iv,
        ciphertext,
        keyFingerprint: body.keyFingerprint?.trim() ?? "",
        replyTo: body.replyTo ?? null,
        forwarded: Boolean(body.forwarded),
        time,
      });

    const message = toChatMessage(created);

    eventBus.emit("forum:message", {
      channelId: channel.id,
      message,
      lastMessage: lastMessagePreview,
      lastSenderId: message.senderId,
      lastSenderName: message.senderName,
      lastMessageTime: message.time,
      messageCount: updatedChannel.messageCount,
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("POST /api/channels/[channelId]/messages failed:", error);
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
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

    await localDb.clearChannelMessages(channelId);
    eventBus.emit("forum:channel-cleared", { channelId });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/channels/[channelId]/messages failed:", error);
    return NextResponse.json(
      { error: "Failed to clear chat." },
      { status: 500 }
    );
  }
}
