"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "@/config/AuthContext";
import { queryKeys } from "@/lib/query-keys";
import type { PresenceState, TypingStateMap } from "@/lib/presence-utils";
import type {
  ActiveCallRoom,
  BroadcastChannelItem,
  ChatMessage,
  ForumChannel,
  RealtimeEventMap,
  ReelItem,
  StatusItem,
} from "@/types";

export const useRealtimeEvents = () => {
  const { user } = useAuthContext();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.uid) return;

    const source = new EventSource("/api/events");
    let hasConnectedOnce = false;
    const seenSignalIds = new Set<string>();
    let signalCursor = new Date(Date.now() - 5_000).toISOString();
    let pollInFlight = false;
    let disposed = false;
    let callPhase: "idle" | "connecting" | "active" = "idle";
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const dispatchCallSignal = (payload: RealtimeEventMap["call:signal"]) => {
      const sigId = payload.id;
      if (sigId) {
        if (seenSignalIds.has(sigId)) return;
        seenSignalIds.add(sigId);
        if (seenSignalIds.size > 300) {
          const oldest = seenSignalIds.values().next().value;
          if (oldest) seenSignalIds.delete(oldest);
        }
      }
      if (
        payload.type === "invite" ||
        payload.type === "join" ||
        payload.type === "leave" ||
        payload.type === "decline"
      ) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.activeCalls });
      }
      window.dispatchEvent(
        new CustomEvent("convo:call-signal", { detail: payload })
      );
    };

    const resyncOnReconnect = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.channels });
      void queryClient.invalidateQueries({ queryKey: queryKeys.activeCalls });
      void queryClient.invalidateQueries({
        queryKey: ["forum", "messages"],
      });
    };

    source.addEventListener("open", () => {
      if (hasConnectedOnce) {
        resyncOnReconnect();
      } else {
        hasConnectedOnce = true;
      }
    });

    const getPollDelayMs = () => {
      if (callPhase === "connecting") return 350;
      if (callPhase === "active") return 1500;
      return 1200;
    };

    const scheduleSignalPoll = (delayMs = getPollDelayMs()) => {
      if (disposed) return;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(() => {
        if (disposed) return;
        if (document.hidden || pollInFlight) {
          scheduleSignalPoll();
          return;
        }
        pollInFlight = true;
        const since = encodeURIComponent(signalCursor);
        void fetch(`/api/calls/signal?since=${since}`, {
          credentials: "include",
        })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              data: {
                signals?: RealtimeEventMap["call:signal"][];
                cursor?: string;
              } | null
            ) => {
              if (!data || disposed) return;
              if (data.cursor) {
                signalCursor = data.cursor;
              }
              if (Array.isArray(data.signals)) {
                for (const sig of data.signals) {
                  dispatchCallSignal(sig);
                }
              }
            }
          )
          .catch(() => {
            // Ignore transient polling error.
          })
          .finally(() => {
            pollInFlight = false;
            scheduleSignalPoll();
          });
      }, delayMs);
    };

    const onCallStateChange = (event: Event) => {
      const next = (event as CustomEvent<{ phase?: "idle" | "connecting" | "active" }>).detail?.phase;
      if (!next) return;
      callPhase = next;
      if (next === "connecting") {
        // Trigger an immediate poll during call setup/handshake.
        scheduleSignalPoll(120);
      }
    };

    window.addEventListener("convo:call-state", onCallStateChange);
    scheduleSignalPoll(350);

    source.addEventListener("connected", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as Partial<PresenceState> & { activeCalls?: ActiveCallRoom[] };
        queryClient.setQueryData<PresenceState>(queryKeys.presence, {
          onlineCount: payload.onlineCount ?? 1,
          onlineUserIds: payload.onlineUserIds ?? [user.uid],
          lastSeenMap: payload.lastSeenMap ?? {},
        });
        if (Array.isArray(payload.activeCalls)) {
          queryClient.setQueryData<ActiveCallRoom[]>(
            queryKeys.activeCalls,
            payload.activeCalls
          );
        }
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("calls:update", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["calls:update"];
        queryClient.setQueryData<ActiveCallRoom[]>(
          queryKeys.activeCalls,
          payload.activeCalls
        );
        void queryClient.invalidateQueries({ queryKey: queryKeys.callHistory });
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("call:signal", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["call:signal"];
        dispatchCallSignal(payload);
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("forum:presence", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:presence"];
        queryClient.setQueryData<PresenceState>(queryKeys.presence, {
          onlineCount: payload.onlineCount,
          onlineUserIds: payload.onlineUserIds,
          lastSeenMap: payload.lastSeenMap,
        });
      } catch {
        // Ignore malformed event.
      }
    });

    const typingExpiryTimers = new Map<string, ReturnType<typeof setTimeout>>();

    source.addEventListener("typing:update", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["typing:update"];
        const timerKey = `${payload.channelId}:${payload.userId}`;
        const existingTimer = typingExpiryTimers.get(timerKey);
        if (existingTimer) {
          clearTimeout(existingTimer);
          typingExpiryTimers.delete(timerKey);
        }

        queryClient.setQueryData<TypingStateMap>(
          queryKeys.typing,
          (old = {}) => {
            const list = (old[payload.channelId] ?? []).filter(
              (t) => t.userId !== payload.userId
            );
            if (payload.isTyping) {
              list.push({
                userId: payload.userId,
                userName: payload.userName,
                updatedAt: Date.now(),
              });
            }
            return { ...old, [payload.channelId]: list };
          }
        );

        if (payload.isTyping) {
          typingExpiryTimers.set(
            timerKey,
            setTimeout(() => {
              typingExpiryTimers.delete(timerKey);
              queryClient.setQueryData<TypingStateMap>(
                queryKeys.typing,
                (old = {}) => {
                  const list = (old[payload.channelId] ?? []).filter(
                    (t) => t.userId !== payload.userId
                  );
                  return { ...old, [payload.channelId]: list };
                }
              );
            }, 4000)
          );
        }
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("forum:message", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:message"];

        queryClient.setQueryData<ChatMessage[]>(
          queryKeys.channelMessages(payload.channelId),
          (old = []) => {
            if (old.some((m) => m.id === payload.message.id)) {
              return old;
            }
            const withoutTemp = old.filter(
              (m) =>
                !(
                  m.id.startsWith("temp-") &&
                  m.senderId === payload.message.senderId &&
                  m.time === payload.message.time
                )
            );
            return [...withoutTemp, payload.message];
          }
        );

        queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
          old?.map((c) =>
            c.id === payload.channelId
              ? {
                  ...c,
                  lastMessage: payload.lastMessage,
                  lastMessageEncrypted: Boolean(payload.message.encrypted),
                  lastMessageCiphertext: payload.message.encrypted
                    ? payload.message.ciphertext ?? ""
                    : "",
                  lastMessageIv: payload.message.encrypted
                    ? payload.message.iv ?? ""
                    : "",
                  lastMessageHasImage: Boolean(payload.message.img),
                  lastSenderId:
                    payload.lastSenderId ?? payload.message.senderId,
                  lastSenderName: payload.lastSenderName,
                  lastMessageTime: payload.lastMessageTime,
                  messageCount: payload.messageCount,
                  updatedAt:
                    payload.message.createdAt || new Date().toISOString(),
                }
              : c
          )
        );
      } catch (error) {
        console.error("Failed to process forum:message event:", error);
      }
    });

    source.addEventListener("forum:message-updated", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:message-updated"];

        queryClient.setQueryData<ChatMessage[]>(
          queryKeys.channelMessages(payload.channelId),
          (old = []) =>
            old.map((m) => (m.id === payload.message.id ? payload.message : m))
        );
        if (payload.lastMessage) {
          queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
            old?.map((c) =>
              c.id === payload.channelId
                ? {
                    ...c,
                    lastMessage: payload.lastMessage ?? c.lastMessage,
                    lastMessageTime:
                      payload.lastMessageTime ?? c.lastMessageTime,
                    updatedAt: new Date().toISOString(),
                  }
                : c
            )
          );
        }
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("forum:channel", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:channel"];

        if (
          payload.channel.type === "dm" &&
          payload.channel.participants &&
          !payload.channel.participants.includes(user.uid)
        ) {
          return;
        }

        queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) => {
          if (!old) return [payload.channel];
          if (old.some((c) => c.id === payload.channel.id)) return old;
          return [...old, payload.channel];
        });
      } catch (error) {
        console.error("Failed to process forum:channel event:", error);
      }
    });

    source.addEventListener("forum:channel-updated", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:channel-updated"];
        queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
          old?.map((c) => (c.id === payload.channel.id ? payload.channel : c))
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("forum:channel-cleared", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["forum:channel-cleared"];
        queryClient.setQueryData<ChatMessage[]>(
          queryKeys.channelMessages(payload.channelId),
          []
        );
        queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
          old?.map((c) =>
            c.id === payload.channelId
              ? {
                  ...c,
                  lastMessage: "",
                  lastMessageEncrypted: false,
                  lastMessageCiphertext: "",
                  lastMessageIv: "",
                  lastMessageHasImage: false,
                  lastSenderId: "",
                  lastSenderName: "",
                  lastMessageTime: "",
                  messageCount: 0,
                }
              : c
          )
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("status:created", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["status:created"];
        queryClient.setQueryData<StatusItem[]>(queryKeys.statuses, (old) => {
          if (!old) return [payload.status];
          if (old.some((s) => s.id === payload.status.id)) return old;
          return [payload.status, ...old];
        });
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("status:deleted", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["status:deleted"];
        queryClient.setQueryData<StatusItem[]>(queryKeys.statuses, (old) =>
          old?.filter((s) => s.id !== payload.statusId)
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("reel:created", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["reel:created"];
        queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) => {
          if (!old) return [payload.reel];
          if (old.some((r) => r.id === payload.reel.id)) return old;
          return [payload.reel, ...old];
        });
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("reel:updated", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["reel:updated"];
        queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) =>
          old?.map((r) => (r.id === payload.reel.id ? payload.reel : r))
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("reel:deleted", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["reel:deleted"];
        queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) =>
          old?.filter((r) => r.id !== payload.reelId)
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("broadcast:created", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["broadcast:created"];
        queryClient.setQueryData<BroadcastChannelItem[]>(
          queryKeys.broadcastChannels,
          (old) => {
            if (!old) return [payload.channel];
            if (old.some((c) => c.id === payload.channel.id)) return old;
            return [payload.channel, ...old];
          }
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("broadcast:updated", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["broadcast:updated"];
        queryClient.setQueryData<BroadcastChannelItem[]>(
          queryKeys.broadcastChannels,
          (old) =>
            old?.map((c) => (c.id === payload.channel.id ? payload.channel : c))
        );
      } catch {
        // Ignore malformed event.
      }
    });

    source.addEventListener("broadcast:deleted", (event) => {
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as RealtimeEventMap["broadcast:deleted"];
        queryClient.setQueryData<BroadcastChannelItem[]>(
          queryKeys.broadcastChannels,
          (old) => old?.filter((c) => c.id !== payload.channelId)
        );
      } catch {
        // Ignore malformed event.
      }
    });

    return () => {
      disposed = true;
      if (pollTimer) clearTimeout(pollTimer);
      window.removeEventListener("convo:call-state", onCallStateChange);
      for (const timer of typingExpiryTimers.values()) {
        clearTimeout(timer);
      }
      typingExpiryTimers.clear();
      source.close();
    };
  }, [user?.uid, queryClient]);
};
