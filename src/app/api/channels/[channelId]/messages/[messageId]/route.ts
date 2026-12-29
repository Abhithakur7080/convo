import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb, toChatMessage } from "@/lib/localdb";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ channelId: string; messageId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { channelId, messageId } = await context.params;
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

    const body = (await request.json()) as {
      action?: "edit" | "react";
      emoji?: string;
      text?: string;
      encrypted?: boolean;
      alg?: "AES-256-GCM";
      iv?: string;
      ciphertext?: string;
      keyFingerprint?: string;
    };

    if (body.action === "react") {
      const emoji = body.emoji?.trim() ?? "";
      if (!emoji || emoji.length > 8) {
        return NextResponse.json({ error: "Invalid emoji." }, { status: 400 });
      }
      const updated = await localDb.toggleMessageReaction({
        channelId,
        messageId,
        userId: sessionUser.uid,
        emoji,
      });
      if (!updated) {
        return NextResponse.json(
          { error: "Message not found." },
          { status: 404 }
        );
      }
      const message = toChatMessage(updated);
      eventBus.emit("forum:message-updated", { channelId, message });
      return NextResponse.json({ message }, { status: 200 });
    }

    const encrypted = Boolean(body.encrypted);
    if (encrypted) {
      if (!body.ciphertext?.trim() || !body.iv?.trim()) {
        return NextResponse.json(
          { error: "Encrypted ciphertext and IV are required." },
          { status: 400 }
        );
      }
    } else if (!body.text?.trim()) {
      return NextResponse.json(
        { error: "Message text cannot be empty." },
        { status: 400 }
      );
    }

    const updated = await localDb.editMessage({
      channelId,
      messageId,
      senderId: sessionUser.uid,
      text: body.text,
      encrypted,
      alg: encrypted ? "AES-256-GCM" : "",
      iv: body.iv?.trim(),
      ciphertext: body.ciphertext?.trim(),
      keyFingerprint: body.keyFingerprint?.trim(),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Message not found or cannot be edited." },
        { status: 403 }
      );
    }

    const message = toChatMessage(updated);
    eventBus.emit("forum:message-updated", { channelId, message });
    return NextResponse.json({ message }, { status: 200 });
  } catch (error) {
    console.error(
      "PATCH /api/channels/[channelId]/messages/[messageId] failed:",
      error
    );
    return NextResponse.json(
      { error: "Failed to update message." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ channelId: string; messageId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { channelId, messageId } = await context.params;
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
    const updated = await localDb.deleteMessage({
      channelId,
      messageId,
      senderId: sessionUser.uid,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Message not found or cannot be deleted." },
        { status: 403 }
      );
    }

    const message = toChatMessage(updated);
    eventBus.emit("forum:message-updated", { channelId, message });
    return NextResponse.json({ message }, { status: 200 });
  } catch (error) {
    console.error(
      "DELETE /api/channels/[channelId]/messages/[messageId] failed:",
      error
    );
    return NextResponse.json(
      { error: "Failed to delete message." },
      { status: 500 }
    );
  }
}
