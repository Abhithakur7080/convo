import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";
import type { ActiveCallRoom } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ACTIVE_CALL_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_UNANSWERED_DM_AGE_MS = 45 * 1000; // 45s (5 rings take ~17s)

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memoryCalls = eventBus.getActiveCalls(sessionUser.uid);
  const memoryById = new Map(memoryCalls.map((c) => [c.callId, c]));
  const logs = await localDb.listCallLogs(sessionUser.uid);
  const nowMs = Date.now();
  const cutoffMs = nowMs - MAX_ACTIVE_CALL_AGE_MS;

  // Source of truth is the database so ended calls never linger as ghost
  // "Answer" / "Join" banners across separate serverless instances.
  const activeCalls: ActiveCallRoom[] = logs
    .filter((log) => {
      if (log.status !== "active" || log.endedAt) return false;
      const startedMs = new Date(log.startedAt).getTime();
      if (!Number.isNaN(startedMs)) {
        if (startedMs < cutoffMs) {
          void localDb.recordCallEnd(log.callId, false).catch(() => {});
          return false;
        }
        // Auto-expire unanswered 1:1 DM calls so stale "Incoming call" banners never stick.
        if (
          log.isDm &&
          log.participantIds.length <= 1 &&
          nowMs - startedMs > MAX_UNANSWERED_DM_AGE_MS
        ) {
          void localDb.recordCallEnd(log.callId, false).catch(() => {});
          return false;
        }
      }
      return true;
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
