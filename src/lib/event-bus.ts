import { EventEmitter } from "node:events";
import type {
  ActiveCallRoom,
  CallParticipant,
  CallSignalPayload,
  RealtimeEventMap,
  RealtimeEventName,
} from "@/types";

class ConvoEventBus {
  private emitter: EventEmitter;
  private userConnectionCounts = new Map<string, number>();
  private lastSeenMap: Record<string, string> = {};
  private activeCalls = new Map<string, ActiveCallRoom>();

  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(500);
  }

  emit<K extends RealtimeEventName>(event: K, payload: RealtimeEventMap[K]) {
    this.emitter.emit(event, payload);
  }

  on<K extends RealtimeEventName>(
    event: K,
    listener: (payload: RealtimeEventMap[K]) => void
  ): () => void {
    this.emitter.on(event, listener);
    return () => {
      this.emitter.off(event, listener);
    };
  }

  seedLastSeen(map: Record<string, string>) {
    this.lastSeenMap = { ...map, ...this.lastSeenMap };
  }

  registerUserConnection(
    userId: string,
    onOfflinePersist?: (userId: string, iso: string) => void,
    onCallEnded?: (callId: string) => void
  ): () => void {
    const prev = this.userConnectionCounts.get(userId) ?? 0;
    this.userConnectionCounts.set(userId, prev + 1);
    this.emitPresence();

    let removed = false;
    return () => {
      if (removed) return;
      removed = true;
      const current = this.userConnectionCounts.get(userId) ?? 1;
      if (current <= 1) {
        this.userConnectionCounts.delete(userId);
        const now = new Date().toISOString();
        this.lastSeenMap[userId] = now;
        onOfflinePersist?.(userId, now);
        this.removeUserFromAllCalls(userId, onCallEnded);
      } else {
        this.userConnectionCounts.set(userId, current - 1);
      }
      this.emitPresence();
    };
  }

  private emitPresence() {
    this.emit("forum:presence", this.getPresenceSnapshot());
  }

  getPresenceSnapshot() {
    const onlineUserIds = Array.from(this.userConnectionCounts.keys());
    return {
      onlineCount: Math.max(0, onlineUserIds.length),
      onlineUserIds,
      lastSeenMap: { ...this.lastSeenMap },
    };
  }

  getOnlineCount(): number {
    return this.userConnectionCounts.size;
  }

  // --- Active Call & Live Stream Room Management ---
  getActiveCalls(forUserId?: string): ActiveCallRoom[] {
    return Array.from(this.activeCalls.values()).filter((room) => {
      if (room.isDm && room.allowedUserIds && forUserId) {
        return room.allowedUserIds.includes(forUserId);
      }
      return true;
    });
  }

  private emitActiveCalls() {
    this.emit("calls:update", { activeCalls: Array.from(this.activeCalls.values()) });
  }

  handleCallSignal(signal: CallSignalPayload, allowedUserIds?: string[]) {
    if (signal.type === "invite" || signal.type === "join") {
      const existing = this.activeCalls.get(signal.callId);
      const participant: CallParticipant = {
        userId: signal.fromUserId,
        userName: signal.fromUserName,
        userPhoto: signal.fromUserPhoto,
        role: signal.role ?? (existing ? "participant" : "host"),
        muted: Boolean(signal.muted),
        cameraOff: Boolean(signal.cameraOff),
        screenSharing: Boolean(signal.screenSharing),
      };

      if (!existing && signal.type === "invite") {
        this.activeCalls.set(signal.callId, {
          callId: signal.callId,
          channelId: signal.channelId,
          roomName: signal.roomName || "Call",
          mode: signal.mode ?? "audio",
          hostId: signal.fromUserId,
          hostName: signal.fromUserName,
          hostPhoto: signal.fromUserPhoto,
          isDm: Boolean(signal.isDm),
          allowedUserIds,
          startedAt: new Date().toISOString(),
          participants: [participant],
        });
        this.emitActiveCalls();
      } else if (existing) {
        if (signal.convertToGroup) {
          existing.isDm = false;
          existing.allowedUserIds = undefined;
          if (signal.roomName) existing.roomName = signal.roomName;
        }
        const idx = existing.participants.findIndex(
          (p) => p.userId === signal.fromUserId
        );
        if (idx === -1) {
          existing.participants.push(participant);
        } else {
          existing.participants[idx] = {
            ...existing.participants[idx]!,
            ...participant,
          };
        }
        this.emitActiveCalls();
      }
    } else if (signal.type === "media") {
      const existing = this.activeCalls.get(signal.callId);
      if (existing) {
        const p = existing.participants.find(
          (item) => item.userId === signal.fromUserId
        );
        if (p) {
          if (signal.muted !== undefined) p.muted = signal.muted;
          if (signal.cameraOff !== undefined) p.cameraOff = signal.cameraOff;
          if (signal.screenSharing !== undefined) {
            p.screenSharing = signal.screenSharing;
          }
          if (signal.handRaised !== undefined) {
            p.handRaised = signal.handRaised;
          }
          this.emitActiveCalls();
        }
      }
    } else if (signal.type === "leave") {
      this.removeParticipantFromCall(signal.callId, signal.fromUserId);
    }

    this.emit("call:signal", signal);
  }

  private removeParticipantFromCall(callId: string, userId: string): boolean {
    const room = this.activeCalls.get(callId);
    if (!room) return false;
    room.participants = room.participants.filter((p) => p.userId !== userId);
    let ended = false;
    // End DM call when either person leaves, or end stream/group call when host leaves or room is empty.
    if (
      room.isDm ||
      room.participants.length === 0 ||
      (room.mode === "stream" && room.hostId === userId)
    ) {
      this.activeCalls.delete(callId);
      ended = true;
    }
    this.emitActiveCalls();
    return ended;
  }

  private removeUserFromAllCalls(
    userId: string,
    onCallEnded?: (callId: string) => void
  ) {
    for (const room of Array.from(this.activeCalls.values())) {
      if (room.participants.some((p) => p.userId === userId)) {
        const ended = this.removeParticipantFromCall(room.callId, userId);
        if (ended) {
          onCallEnded?.(room.callId);
        }
        this.emit("call:signal", {
          type: "leave",
          callId: room.callId,
          channelId: room.channelId,
          fromUserId: userId,
          fromUserName: "",
          fromUserPhoto: "",
        });
      }
    }
  }
}

declare global {
  var __convoCallsEventBus: ConvoEventBus | undefined;
}

export const eventBus: ConvoEventBus =
  globalThis.__convoCallsEventBus ?? new ConvoEventBus();

globalThis.__convoCallsEventBus = eventBus;
