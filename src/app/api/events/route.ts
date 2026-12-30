import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return new Response("Unauthorized", { status: 401 });
  }

  const seededLastSeen = await localDb.getLastSeenMap();
  eventBus.seedLastSeen(seededLastSeen);

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed by client.
        }
      };

      const unregisterPresence = eventBus.registerUserConnection(
        sessionUser.uid,
        (userId) => {
          void localDb.touchLastSeen(userId);
        },
        (endedCallId) => {
          void localDb
            .recordCallEnd(endedCallId, false)
            .then(async (log) => {
              if (!log) return;
              const updated = await localDb.updateCallEventMessage({
                callId: endedCallId,
                status: log.status,
                participantCount: log.participantIds.length,
              });
              if (updated) {
                eventBus.emit("forum:message-updated", {
                  channelId: updated.message.channelId,
                  message: {
                    ...updated.message,
                    encrypted: Boolean(updated.message.encrypted),
                  },
                  lastMessage: updated.lastMessagePreview,
                  lastMessageTime: updated.lastMessageTime,
                });
              }
            })
            .catch(() => {});
        }
      );

      send("connected", {
        ...eventBus.getPresenceSnapshot(),
        activeCalls: eventBus.getActiveCalls(sessionUser.uid),
        ts: Date.now(),
      });

      const canReceiveChannel = (channelId: string) =>
        !channelId.startsWith("dm-") || channelId.includes(sessionUser.uid);

      const unsubs = [
        eventBus.on("forum:message", (p) => {
          if (canReceiveChannel(p.channelId)) send("forum:message", p);
        }),
        eventBus.on("forum:message-updated", (p) => {
          if (canReceiveChannel(p.channelId)) send("forum:message-updated", p);
        }),
        eventBus.on("forum:channel", (p) => {
          if (
            p.channel.type === "dm" &&
            p.channel.participants &&
            !p.channel.participants.includes(sessionUser.uid)
          ) {
            return;
          }
          send("forum:channel", p);
        }),
        eventBus.on("forum:channel-updated", (p) => {
          if (
            p.channel.type === "dm" &&
            p.channel.participants &&
            !p.channel.participants.includes(sessionUser.uid)
          ) {
            return;
          }
          send("forum:channel-updated", p);
        }),
        eventBus.on("forum:channel-cleared", (p) => {
          if (canReceiveChannel(p.channelId)) send("forum:channel-cleared", p);
        }),
        eventBus.on("forum:presence", (p) => send("forum:presence", p)),
        eventBus.on("typing:update", (p) => {
          if (p.userId !== sessionUser.uid) {
            send("typing:update", p);
          }
        }),
        eventBus.on("calls:update", () =>
          send("calls:update", {
            activeCalls: eventBus.getActiveCalls(sessionUser.uid),
          })
        ),
        eventBus.on("call:signal", (p) => {
          if (p.fromUserId === sessionUser.uid) return;
          if (p.targetUserId && p.targetUserId !== sessionUser.uid) return;
          send("call:signal", p);
        }),
        eventBus.on("status:created", (p) => send("status:created", p)),
        eventBus.on("status:deleted", (p) => send("status:deleted", p)),
        eventBus.on("reel:created", (p) => send("reel:created", p)),
        eventBus.on("reel:updated", (p) => send("reel:updated", p)),
        eventBus.on("reel:deleted", (p) => send("reel:deleted", p)),
        eventBus.on("broadcast:created", (p) => send("broadcast:created", p)),
        eventBus.on("broadcast:updated", (p) => send("broadcast:updated", p)),
        eventBus.on("broadcast:deleted", (p) => send("broadcast:deleted", p)),
      ];

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 25_000);

      const cleanup = () => {
        clearInterval(heartbeat);
        for (const unsub of unsubs) unsub();
        unregisterPresence();
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };

      request.signal.addEventListener("abort", cleanup, { once: true });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
