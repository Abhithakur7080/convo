import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";
import type { ActiveCallRoom } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ACTIVE_CALL_AGE_MS = 2 * 60 * 60 * 1000;

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memoryCalls = eventBus.getActiveCalls(sessionUser.uid);
  const memoryById = new Map(memoryCalls.map((c) => [c.callId, c]));
  const logs = await localDb.listCallLogs(sessionUser.uid);
  const cutoffMs = Date.now() - MAX_ACTIVE_CALL_AGE_MS;

  // Source of truth is the database so ended calls never linger as ghost
  // "Answer" / "Join" banners across separate serverless instances.
  const activeCalls: ActiveCallRoom[] = logs
    .filter((log) => {
      if (log.status !== "active" || log.endedAt) return false;
      const startedMs = new Date(log.startedAt).getTime();
      return Number.isNaN(startedMs) || startedMs >= cutoffMs;
    })
    .map((log) => {
      const mem = memoryById.get(log.callId);
      if (mem) return mem;
      return {
        callId: log.callId,
        channelId: log.channelId,
        roomName: log.roomName,
        mode: log.mode,
        hostId: log.callerId,
        hostName: log.callerName,
        hostPhoto: log.callerPhoto,
        isDm: log.isDm,
        allowedUserIds: log.allowedUserIds,
        startedAt: log.startedAt,
        participants: log.participantIds.map((uid) => ({
          userId: uid,
          userName: uid === log.callerId ? log.callerName : "Participant",
          userPhoto: uid === log.callerId ? log.callerPhoto : "/user.png",
          role: uid === log.callerId ? "host" : "participant",
          muted: false,
          cameraOff: log.mode === "audio",
          screenSharing: false,
        })),
      };
    });

  return NextResponse.json({ activeCalls }, { status: 200 });
}
