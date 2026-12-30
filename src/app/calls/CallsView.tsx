"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Link2,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Radio,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useAuthContext } from "@/config/AuthContext";
import { useCall } from "@/components/CallProvider";
import { useChannelsQuery } from "@/hooks/useForum";
import { usePresenceQuery } from "@/hooks/usePresence";
import {
  useCallHistoryQuery,
  useClearCallHistoryMutation,
  usePeopleQuery,
  useStartDirectChatMutation,
} from "@/hooks/useSocial";
import ChannelIcon from "@/components/ChannelIcon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, extractMeetCode } from "@/lib/utils";
import type { CallLogItem, CallMode } from "@/types";

function formatCallTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatDuration(startedAt: string, endedAt?: string): string | null {
  if (!endedAt) return null;
  const diffSec = Math.max(
    0,
    Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}m ${secs}s`;
}

const CallsView = () => {
  const { user } = useAuthContext();
  const { activeCalls, currentCall, startCall, joinCall } = useCall();
  const { data: callLogs = [], isLoading } = useCallHistoryQuery();
  const clearHistoryMutation = useClearCallHistoryMutation();
  const { data: people = [] } = usePeopleQuery();
  const { data: channels = [] } = useChannelsQuery();
  const { data: presence } = usePresenceQuery();
  const startDmMutation = useStartDirectChatMutation();

  const [query, setQuery] = useState("");
  const [meetCodeInput, setMeetCodeInput] = useState("");
  const [quickMode, setQuickMode] = useState<CallMode>("audio");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("code");
    const parsed = param ? extractMeetCode(param) : null;
    if (parsed) {
      queueMicrotask(() => setMeetCodeInput(parsed));
    }
  }, []);

  const handleJoinByCode = () => {
    const code = extractMeetCode(meetCodeInput);
    if (!code) return;
    const existing = activeCalls.find(
      (c) => c.channelId === `meet-${code}` || c.roomName === code
    );
    if (existing) {
      void joinCall(existing);
    } else {
      void startCall({
        channelId: `meet-${code}`,
        roomName: code,
        mode: "video",
        isDm: false,
      });
    }
    setMeetCodeInput("");
  };

  const q = query.trim().toLowerCase();

  const filteredLogs = useMemo(
    () =>
      callLogs.filter(
        (log) =>
          !q ||
          log.roomName.toLowerCase().includes(q) ||
          log.callerName.toLowerCase().includes(q)
      ),
    [callLogs, q]
  );

  const otherPeople = useMemo(
    () =>
      people.filter(
        (p) =>
          p.uid !== user?.uid &&
          (!q || p.displayName.toLowerCase().includes(q))
      ),
    [people, user?.uid, q]
  );

  const groupChannels = useMemo(
    () =>
      channels.filter(
        (c) => c.type !== "dm" && (!q || c.name.toLowerCase().includes(q))
      ),
    [channels, q]
  );

  const handleDirectCall = async (personUid: string, personName: string, mode: CallMode) => {
    try {
      const dmChannel = await startDmMutation.mutateAsync(personUid);
      await startCall({
        channelId: dmChannel.id,
        roomName: personName,
        mode,
        isDm: true,
      });
    } catch {
      // Error toast handled by mutation onError.
    }
  };

  const handleRedial = (log: CallLogItem) => {
    void startCall({
      channelId: log.channelId,
      roomName: log.roomName,
      mode: log.mode,
      isDm: log.isDm,
    });
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-wa-sidebar">
      {/* Left Calls Pane */}
      <aside className="flex h-full w-full shrink-0 flex-col border-r border-wa-divider bg-wa-sidebar sm:w-[340px] lg:w-[380px]">
        <div className="flex h-[60px] shrink-0 items-center justify-between px-4">
          <h1 className="text-[21px] font-bold tracking-tight text-foreground">
            Calls
          </h1>
          {callLogs.length > 0 && (
            <button
              type="button"
              onClick={() => clearHistoryMutation.mutate()}
              title="Clear call history"
              aria-label="Clear call history"
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active hover:text-destructive"
            >
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>

        <div className="space-y-2 border-b border-wa-divider px-3 pb-3">
          <div className="flex items-center rounded-lg bg-wa-panel px-3 py-1.5">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-wa-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search calls or contacts"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinByCode();
            }}
            className="flex items-center gap-2"
          >
            <div className="flex flex-1 items-center rounded-lg bg-wa-panel px-3 py-1.5">
              <Link2 className="mr-2 h-4 w-4 shrink-0 text-wa-icon" />
              <input
                type="text"
                value={meetCodeInput}
                onChange={(e) => setMeetCodeInput(e.target.value)}
                placeholder="Enter code (abc-defg-hij)"
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <button
              type="submit"
              disabled={!extractMeetCode(meetCodeInput)}
              className="shrink-0 rounded-lg bg-wa-green px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-wa-teal disabled:opacity-45"
            >
              Join
            </button>
          </form>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto py-2">
          {/* Active Calls / Live Streams */}
          {activeCalls.length > 0 && (
            <div className="px-3 pb-3">
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-wa-green">
                Active Now ({activeCalls.length})
              </p>
              <div className="space-y-1">
                {activeCalls.map((call) => {
                  const isJoined = currentCall?.callId === call.callId;
                  return (
                    <div
                      key={call.callId}
                      className="flex items-center gap-3 rounded-xl border border-wa-green/30 bg-wa-green/10 px-3 py-2.5"
                    >
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white",
                          call.mode === "stream" ? "bg-rose-600" : "bg-wa-green"
                        )}
                      >
                        {call.mode === "stream" ? (
                          <Radio className="h-5 w-5" />
                        ) : call.mode === "video" ? (
                          <Video className="h-5 w-5" />
                        ) : (
                          <PhoneCall className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {call.roomName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {call.mode === "stream"
                            ? `${call.hostName} is live`
                            : call.isDm
                              ? `Direct ${call.mode} call`
                              : `Group ${call.mode} call \u2022 ${call.participants.length} joined`}
                        </p>
                      </div>
                      {!isJoined && (
                        <button
                          type="button"
                          onClick={() => void joinCall(call)}
                          className={cn(
                            "shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-white transition hover:opacity-90",
                            call.mode === "stream" ? "bg-rose-600" : "bg-wa-green"
                          )}
                        >
                          {call.mode === "stream" ? "Watch" : "Join"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Call History */}
          <div className="px-3">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Recent
            </p>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <span className="loader" />
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-wa-panel text-wa-icon">
                  <Phone className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No recent calls
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Start an audio call, video call, or live stream from the right
                  panel.
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {filteredLogs.map((log) => {
                  const isOutgoing = log.callerId === user?.uid;
                  const isMissed =
                    !isOutgoing &&
                    (log.status === "missed" || log.status === "declined");
                  const duration = formatDuration(log.startedAt, log.endedAt);
                  const subtitle = isMissed
                    ? log.isDm
                      ? `Missed ${log.mode} call`
                      : `Missed group ${log.mode === "stream" ? "stream" : "call"}`
                    : `${isOutgoing ? "Outgoing" : "Incoming"} ${
                        log.isDm ? "direct" : "group"
                      } ${log.mode}${duration && log.status === "completed" ? ` \u2022 ${duration}` : ""}`;

                  return (
                    <div
                      key={log.id}
                      className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-wa-hover"
                    >
                      <Avatar className="h-10 w-10 border border-wa-divider">
                        <AvatarImage
                          src={log.callerPhoto || "/user.png"}
                          alt={log.roomName}
                        />
                        <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                          {log.roomName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={cn(
                              "truncate text-sm font-medium",
                              isMissed ? "text-destructive" : "text-foreground"
                            )}
                          >
                            {log.roomName}
                          </p>
                          <span className="shrink-0 text-[11px] text-wa-bubble-meta">
                            {formatCallTime(log.startedAt)}
                          </span>
                        </div>
                        <p
                          className={cn(
                            "flex items-center gap-1 truncate text-xs",
                            isMissed
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {isMissed ? (
                            <PhoneMissed className="h-3.5 w-3.5 shrink-0" />
                          ) : isOutgoing ? (
                            <PhoneOutgoing className="h-3.5 w-3.5 shrink-0 text-wa-green" />
                          ) : (
                            <PhoneIncoming className="h-3.5 w-3.5 shrink-0 text-wa-green" />
                          )}
                          <span className="truncate">{subtitle}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRedial(log)}
                        title={`Call ${log.roomName}`}
                        aria-label={`Call ${log.roomName}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-wa-icon transition hover:bg-wa-active hover:text-wa-green"
                      >
                        {log.mode === "video" ? (
                          <Video className="h-4 w-4" />
                        ) : log.mode === "stream" ? (
                          <Radio className="h-4 w-4" />
                        ) : (
                          <Phone className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Right Quick-Start Calls Panel */}
      <main className="hidden min-w-0 flex-1 flex-col overflow-y-auto bg-wa-panel/40 p-6 sm:flex lg:p-10">
        <div className="mx-auto w-full max-w-2xl space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-foreground">
              Start a call or stream
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a call mode and pick a person for a private direct call or
              a group channel for everyone.
            </p>
          </div>

          {/* Mode Selector Cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                mode: "audio" as const,
                label: "Audio Call",
                desc: "Clear voice calls",
                icon: Phone,
                color: "bg-wa-green",
              },
              {
                mode: "video" as const,
                label: "Video Call",
                desc: "Face-to-face video",
                icon: Video,
                color: "bg-[#0284c7]",
              },
              {
                mode: "stream" as const,
                label: "Go Live",
                desc: "Stream to a room",
                icon: Radio,
                color: "bg-rose-600",
              },
            ].map(({ mode, label, desc, icon: Icon, color }) => {
              const selected = quickMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setQuickMode(mode)}
                  className={cn(
                    "flex flex-col items-center rounded-2xl border p-4 text-center transition",
                    selected
                      ? "border-wa-green bg-card shadow-sm ring-1 ring-wa-green/40"
                      : "border-wa-divider bg-card/70 hover:bg-card"
                  )}
                >
                  <span
                    className={cn(
                      "mb-2 flex h-11 w-11 items-center justify-center rounded-full text-white",
                      color
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {label}
                  </span>
                  <span className="mt-0.5 text-xs text-muted-foreground">
                    {desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* People (Direct Calls — hidden for Live Stream) */}
          {quickMode !== "stream" && (
            <section className="rounded-2xl border border-wa-divider bg-card p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Direct Call — People ({otherPeople.length})
            </p>
            <div className="divide-y divide-wa-divider/60">
              {otherPeople.map((person) => {
                const isOnline = presence.onlineUserIds.includes(person.uid);
                return (
                  <div
                    key={person.uid}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative shrink-0">
                        <Avatar className="h-9 w-9 border border-wa-divider">
                          <AvatarImage
                            src={person.photoURL || "/user.png"}
                            alt={person.displayName}
                          />
                          <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                            {person.displayName.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-wa-badge" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {person.displayName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {isOnline ? "Online" : person.about || "Member"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={startDmMutation.isPending}
                      onClick={() =>
                        void handleDirectCall(
                          person.uid,
                          person.displayName,
                          quickMode
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-wa-green px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    >
                      {quickMode === "video" ? (
                        <Video className="h-3.5 w-3.5" />
                      ) : (
                        <Phone className="h-3.5 w-3.5" />
                      )}
                      <span>Call</span>
                    </button>
                  </div>
                );
              })}
            </div>
            </section>
          )}

          {/* Group Channels */}
          <section className="rounded-2xl border border-wa-divider bg-card p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Group Call — Rooms ({groupChannels.length})
            </p>
            <div className="divide-y divide-wa-divider/60">
              {groupChannels.map((channel) => (
                <div
                  key={channel.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: channel.color }}
                    >
                      <ChannelIcon icon={channel.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {channel.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {channel.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void startCall({
                        channelId: channel.id,
                        roomName: channel.name,
                        mode: quickMode,
                        isDm: false,
                      })
                    }
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90",
                      quickMode === "stream" ? "bg-rose-600" : "bg-wa-green"
                    )}
                  >
                    {quickMode === "video" ? (
                      <Video className="h-3.5 w-3.5" />
                    ) : quickMode === "stream" ? (
                      <Radio className="h-3.5 w-3.5" />
                    ) : (
                      <Phone className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {quickMode === "stream" ? "Go live" : "Start"}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default CallsView;
