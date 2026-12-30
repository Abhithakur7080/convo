"use client";

import { useMemo, useState } from "react";
import { Forward, Loader2, Search, X } from "lucide-react";
import { useAuthContext } from "@/config/AuthContext";
import { useChannelsQuery, useForwardMessageMutation } from "@/hooks/useForum";
import { usePeopleQuery, useStartDirectChatMutation } from "@/hooks/useSocial";
import ChannelIcon from "@/components/ChannelIcon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface ForwardMessageModalProps {
  text: string | null;
  onClose: () => void;
}

const formatNow = (): string => {
  const now = new Date();
  let hour = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minutes < 10 ? `0${minutes}` : minutes} ${ampm}`;
};

const ForwardMessageModal = ({ text, onClose }: ForwardMessageModalProps) => {
  const { user } = useAuthContext();
  const { data: channels = [] } = useChannelsQuery();
  const { data: people = [] } = usePeopleQuery();
  const startDmMutation = useStartDirectChatMutation();
  const forwardMutation = useForwardMessageMutation();
  const [query, setQuery] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const groupChannels = useMemo(
    () =>
      channels.filter(
        (c) => c.type !== "dm" && (!q || c.name.toLowerCase().includes(q))
      ),
    [channels, q]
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

  if (text === null) return null;

  const handleForwardToChannel = async (channelId: string) => {
    setSendingId(channelId);
    try {
      await forwardMutation.mutateAsync({
        targetChannelId: channelId,
        text,
        time: formatNow(),
      });
      onClose();
    } catch {
      // Error toast handled by mutation onError.
    } finally {
      setSendingId(null);
    }
  };

  const handleForwardToPerson = async (personUid: string) => {
    setSendingId(personUid);
    try {
      const dmChannel = await startDmMutation.mutateAsync(personUid);
      await forwardMutation.mutateAsync({
        targetChannelId: dmChannel.id,
        text,
        time: formatNow(),
      });
      onClose();
    } catch {
      // Error toast handled by mutation onError.
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-wa-divider bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[80vh] sm:animate-scale-up-center sm:rounded-xl sm:pb-0"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-wa-divider sm:hidden"
        />
        <div className="flex items-center justify-between border-b border-wa-divider px-4 py-3">
          <div className="flex items-center gap-2">
            <Forward className="h-4 w-4 text-wa-green" />
            <h2 className="text-sm font-semibold text-foreground">
              Forward message to...
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-wa-icon hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-wa-divider p-3">
          <div className="flex items-center rounded-lg bg-wa-panel px-3 py-1.5">
            <Search className="mr-2 h-4 w-4 text-wa-icon" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people or channels..."
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <p className="mt-2 line-clamp-2 rounded-md border-l-2 border-wa-green bg-wa-panel/70 px-2.5 py-1.5 text-xs text-muted-foreground">
            {text}
          </p>
        </div>

        <div className="thin-scrollbar flex-1 space-y-3 overflow-y-auto p-3">
          {otherPeople.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                People
              </p>
              <div className="space-y-0.5">
                {otherPeople.map((person) => (
                  <button
                    key={person.uid}
                    type="button"
                    disabled={sendingId !== null}
                    onClick={() => void handleForwardToPerson(person.uid)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition hover:bg-wa-hover disabled:opacity-60"
                  >
                    <Avatar className="h-9 w-9 border border-wa-divider">
                      <AvatarImage
                        src={person.photoURL || "/user.png"}
                        alt={person.displayName}
                      />
                      <AvatarFallback>
                        {person.displayName.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="flex-1 truncate text-sm font-medium text-foreground">
                      {person.displayName}
                    </span>
                    {sendingId === person.uid ? (
                      <Loader2 className="h-4 w-4 animate-spin text-wa-green" />
                    ) : (
                      <Forward className="h-4 w-4 text-wa-icon" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {groupChannels.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Group Channels
              </p>
              <div className="space-y-0.5">
                {groupChannels.map((channel) => (
                  <button
                    key={channel.id}
                    type="button"
                    disabled={sendingId !== null}
                    onClick={() => void handleForwardToChannel(channel.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition hover:bg-wa-hover disabled:opacity-60"
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: channel.color }}
                    >
                      <ChannelIcon icon={channel.icon} className="h-4 w-4" />
                    </div>
                    <span className="flex-1 truncate text-sm font-medium text-foreground">
                      {channel.name}
                    </span>
                    {sendingId === channel.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-wa-green" />
                    ) : (
                      <Forward className="h-4 w-4 text-wa-icon" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForwardMessageModal;
