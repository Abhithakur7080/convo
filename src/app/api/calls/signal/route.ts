import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb, toChatMessage } from "@/lib/localdb";
import type { CallMode, CallSignalType } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sinceParam = searchParams.get("since")?.trim();
    const defaultSince = new Date(Date.now() - 15_000).toISOString();
    const sinceIso =
      sinceParam && !Number.isNaN(new Date(sinceParam).getTime())
        ? sinceParam
        : defaultSince;

    const signals = await localDb.listCallSignalsSince({
      userId: sessionUser.uid,
      sinceIso,
    });
    const nextCursor =
      signals.length > 0 ? signals[signals.length - 1]!.createdAt : sinceIso;

    return NextResponse.json({ signals, cursor: nextCursor }, { status: 200 });
  } catch (error) {
    console.error("GET /api/calls/signal failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch call signals." },
      { status: 500 }
    );
  }
}

const ALLOWED_TYPES = new Set<CallSignalType>([
  "invite",
  "join",
  "offer",
  "answer",
  "ice",
  "leave",
  "decline",
  "media",
]);

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      type?: CallSignalType;
      callId?: string;
      channelId?: string;
      roomName?: string;
      mode?: CallMode;
      isDm?: boolean;
      targetUserId?: string;
      role?: "host" | "participant" | "viewer";
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
      muted?: boolean;
      cameraOff?: boolean;
      screenSharing?: boolean;
      handRaised?: boolean;
      reactionEmoji?: string;
      chatText?: string;
      chatId?: string;
      convertToGroup?: boolean;
      whiteboardScene?: string;
      whiteboardClear?: boolean;
      whiteboardCursor?: { x: number; y: number };
    };

    if (!body.type || !ALLOWED_TYPES.has(body.type)) {
      return NextResponse.json(
        { error: "Invalid call signal type." },
        { status: 400 }
      );
    }

    if (!body.callId || !body.channelId) {
      return NextResponse.json(
        { error: "callId and channelId are required." },
        { status: 400 }
      );
    }

    const channel = await localDb.findChannelById(body.channelId);
    const convertToGroup = Boolean(body.convertToGroup);
    const isDm = !convertToGroup && (channel?.type === "dm" || Boolean(body.isDm));
    let targetUserId = body.targetUserId;
    let allowedUserIds: string[] | undefined;

    // For 1:1 Direct Messages, strictly authorize & target only the other participant
    // (unless explicitly adding a person to convert the call into a group call).
    if (isDm) {
      if (!channel?.participants?.includes(sessionUser.uid)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      allowedUserIds = channel.participants;
      const peerId = channel.participants.find((id) => id !== sessionUser.uid);
      if (!peerId) {
        return NextResponse.json(
          { error: "Direct call recipient not found." },
          { status: 400 }
        );
      }
      targetUserId = peerId;
    }

    const signalPayload = {
      id: `sig-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      type: body.type,
      callId: body.callId,
      channelId: body.channelId,
      roomName: body.roomName,
      mode: body.mode,
      isDm,
      fromUserId: sessionUser.uid,
      fromUserName: sessionUser.displayName,
      fromUserPhoto: sessionUser.photoURL,
      targetUserId,
      role: body.role,
      sdp: body.sdp,
      candidate: body.candidate,
      muted: body.muted,
      cameraOff: body.cameraOff,
      screenSharing: body.screenSharing,
      handRaised: body.handRaised,
      reactionEmoji: body.reactionEmoji,
      chatText: body.chatText?.slice(0, 500),
      chatId: body.chatId,
      convertToGroup,
      whiteboardScene: body.whiteboardScene,
      whiteboardClear: body.whiteboardClear,
      whiteboardCursor: body.whiteboardCursor,
    };

    // Persist signal immediately so peers receive WebRTC handshake messages with minimal delay.
    const persistSignalPromise = localDb.pushCallSignal(
      signalPayload,
      allowedUserIds
    );
    eventBus.handleCallSignal(signalPayload, allowedUserIds);

    // Persist call history lifecycle events + in-chat call event bubble in parallel.
    if (body.type === "invite" && !convertToGroup) {
      const [, created] = await Promise.all([
        localDb.recordCallStart({
          callId: body.callId,
          channelId: body.channelId,
          roomName:
            body.roomName ||
            (isDm ? "Direct call" : channel?.name || "Group call"),
          mode: body.mode ?? "audio",
          isDm,
          callerId: sessionUser.uid,
          callerName: sessionUser.displayName,
          callerPhoto: sessionUser.photoURL,
          allowedUserIds,
        }),
        localDb.createCallEventMessage({
          channelId: body.channelId,
          callerId: sessionUser.uid,
          callerName: sessionUser.displayName,
          callerPhoto: sessionUser.photoURL,
          callId: body.callId,
          mode: body.mode ?? "audio",
          isDm,
        }),
        persistSignalPromise,
      ]);
      if (created) {
        eventBus.emit("forum:message", {
          channelId: body.channelId,
          message: toChatMessage(created.message),
          lastMessage: created.lastMessagePreview,
          lastSenderId: sessionUser.uid,
          lastSenderName: sessionUser.displayName,
          lastMessageTime: created.message.time,
          messageCount: created.channel.messageCount,
        });
      }
    } else if (body.type === "join") {
      await Promise.all([
        persistSignalPromise,
        localDb.recordCallJoin(body.callId, sessionUser.uid),
      ]);
    } else if (body.type === "decline") {
      const [, log] = await Promise.all([
        persistSignalPromise,
        localDb.recordCallEnd(body.callId, true),
      ]);
      if (log) {
        const updated = await localDb.updateCallEventMessage({
          callId: body.callId,
          status: "declined",
          participantCount: log.participantIds.length,
        });
        if (updated) {
          eventBus.emit("forum:message-updated", {
            channelId: updated.message.channelId,
            message: toChatMessage(updated.message),
            lastMessage: updated.lastMessagePreview,
            lastMessageTime: updated.lastMessageTime,
          });
        }
      }
    } else {
      await persistSignalPromise;
    }

    if (body.type === "join") {
      const activeRoom = eventBus
        .getActiveCalls()
        .find((room) => room.callId === body.callId);
      if (activeRoom) {
        const updated = await localDb.updateCallEventMessage({
          callId: body.callId,
          participantCount: activeRoom.participants.length,
        });
        if (updated) {
          eventBus.emit("forum:message-updated", {
            channelId: updated.message.channelId,
            message: toChatMessage(updated.message),
          });
        }
      }
    }

    if (body.type === "leave") {
      const stillActive = eventBus
        .getActiveCalls()
        .some((room) => room.callId === body.callId);
      if (isDm || !stillActive) {
        const log = await localDb.recordCallEnd(body.callId, false);
        if (log) {
          const durationSec = log.endedAt
            ? Math.max(
                0,
                Math.round(
                  (new Date(log.endedAt).getTime() -
                    new Date(log.startedAt).getTime()) /
                    1000
                )
              )
            : 0;
          const updated = await localDb.updateCallEventMessage({
            callId: body.callId,
            status: log.status,
            participantCount: log.participantIds.length,
            durationSec,
          });
          if (updated) {
            eventBus.emit("forum:message-updated", {
              channelId: updated.message.channelId,
              message: toChatMessage(updated.message),
              lastMessage: updated.lastMessagePreview,
              lastMessageTime: updated.lastMessageTime,
            });
          }
        }
      }
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("POST /api/calls/signal failed:", error);
    return NextResponse.json(
      { error: "Failed to process call signal." },
      { status: 500 }
    );
  }
}
