"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BellOff,
  CheckCheck,
  ChevronDown,
  Heart,
  Loader2,
  MailOpen,
  PhoneMissed,
  RefreshCw,
  Video,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { userSelector } from "@/redux/userSlice";
import { chatSelector, setActiveChannel } from "@/redux/chatSlice";
import { useChannelsQuery } from "@/hooks/useForum";
import { usePresenceQuery, useTypingMapQuery } from "@/hooks/usePresence";
import { usePeopleQuery, useStartDirectChatMutation } from "@/hooks/useSocial";
import {
  isChatMuted,
  useChatPrefs,
  type ChatListTag,
} from "@/hooks/useChatPrefs";
import { useCall } from "@/components/CallProvider";
import {
  formatChatListFullTime,
  formatChatListTime,
  formatLastSeen,
} from "@/lib/presence-utils";
import { decryptText, resolveChannelKeyInfo } from "@/lib/e2ee";
import { subscribeChannelKeyChanges } from "@/hooks/useChannelKey";
import ChannelIcon from "@/components/ChannelIcon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatFilterTab } from "@/components/Search";
import type { ForumChannel, UserProfile } from "@/types";

type UnifiedChatItem =
  | {
      kind: "dm";
      id: string;
      channelKey: string;
      person: UserProfile;
      dm?: ForumChannel;
      hasActivity: boolean;
      sortTime: number;
    }
  | {
      kind: "group";
      id: string;
      channelKey: string;
      channel: ForumChannel;
      hasActivity: boolean;
      sortTime: number;
    };

const toTimestamp = (iso?: string): number => {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

interface UsersProps {
  filterTab?: ChatFilterTab;
  listFilter?: ChatListTag;
  selectMode?: boolean;
  onExitSelectMode?: () => void;
}

const Users = ({
  filterTab = "all",
  listFilter = "",
  selectMode = false,
  onExitSelectMode,
}: UsersProps) => {
  const { user } = useAuthContext();
  const { searchQuery } = useAppSelector(userSelector);
  const { channelId } = useAppSelector(chatSelector);
  const dispatch = useAppDispatch();

  const {
    data: channels = [],
    isLoading: channelsLoading,
    isError: channelsError,
    refetch: refetchChannels,
  } = useChannelsQuery();
  const { data: people = [], isLoading: peopleLoading } = usePeopleQuery();
  const { data: presence } = usePresenceQuery();
  const { data: typingMap } = useTypingMapQuery();
  const { activeCalls } = useCall();
  const {
    prefs,
    setMute,
    toggleFavourite,
    setFavouritesBulk,
    toggleUnread,
    markRead,
  } = useChatPrefs();
  const startDmMutation = useStartDirectChatMutation();

  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [keyVersion, setKeyVersion] = useState(0);
  const [decryptedPreviews, setDecryptedPreviews] = useState<
    Record<string, { sig: string; text: string }>
  >({});

  useEffect(() => {
    return subscribeChannelKeyChanges(() => {
      setKeyVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    const targets = channels.filter(
      (c) =>
        Boolean(c.lastMessageEncrypted) &&
        Boolean(c.lastMessageCiphertext) &&
        Boolean(c.lastMessageIv)
    );
    if (targets.length === 0) return;

    void Promise.all(
      targets.map(async (c) => {
        const sig = `${c.lastMessageIv}:${c.lastMessageCiphertext}:${keyVersion}`;
        const keyInfo = await resolveChannelKeyInfo(c.id);
        const plain = await decryptText(
          c.lastMessageCiphertext!,
          c.lastMessageIv!,
          keyInfo.keyB64
        );
        return plain !== null ? { id: c.id, sig, text: plain } : null;
      })
    ).then((results) => {
      if (!active) return;
      setDecryptedPreviews((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const item of results) {
          if (!item) continue;
          const existing = prev[item.id];
          if (!existing || existing.sig !== item.sig || existing.text !== item.text) {
            next[item.id] = { sig: item.sig, text: item.text };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });

    return () => {
      active = false;
    };
  }, [channels, keyVersion]);

  const getChannelPreviewText = (channel?: ForumChannel): string => {
    if (!channel?.lastMessage) return "";
    if (channel.lastMessageEncrypted && channel.lastMessageCiphertext && channel.lastMessageIv) {
      const sig = `${channel.lastMessageIv}:${channel.lastMessageCiphertext}:${keyVersion}`;
      const entry = decryptedPreviews[channel.id];
      if (entry && entry.sig === sig && entry.text) {
        return entry.text;
      }
    }
    if (
      channel.lastMessageEncrypted &&
      channel.lastMessageHasImage &&
      !channel.lastMessageCiphertext
    ) {
      return "Photo";
    }
    return channel.lastMessage;
  };

  const q = searchQuery.trim().toLowerCase();
  const currentUserId = user?.uid ?? "";
  const currentUserName = user?.displayName ?? "";

  const isSentByMe = (senderId?: string, senderName?: string): boolean => {
    if (senderId) return senderId === currentUserId;
    return Boolean(currentUserName && senderName === currentUserName);
  };

  // Combined WhatsApp-style list: DMs + group channels sorted with latest activity on top
  const combinedItems = useMemo<UnifiedChatItem[]>(() => {
    const items: UnifiedChatItem[] = [];

    for (const person of people) {
      if (person.uid === currentUserId) continue;
      if (
        q &&
        !person.displayName.toLowerCase().includes(q) &&
        !person.email.toLowerCase().includes(q)
      ) {
        continue;
      }

      const sorted = [currentUserId, person.uid].sort();
      const expectedId = `dm-${sorted[0]}-${sorted[1]}`;
      const dm = channels.find((c) => c.id === expectedId);
      const hasActivity = Boolean(dm && (dm.messageCount > 0 || dm.lastMessage));
      items.push({
        kind: "dm",
        id: `person-${person.uid}`,
        channelKey: expectedId,
        person,
        dm,
        hasActivity,
        sortTime: hasActivity ? toTimestamp(dm?.updatedAt) : 0,
      });
    }

    for (const channel of channels) {
      if (channel.type === "dm") continue;
      if (
        q &&
        !channel.name.toLowerCase().includes(q) &&
        !channel.description.toLowerCase().includes(q)
      ) {
        continue;
      }
      const hasActivity = Boolean(channel.messageCount > 0 || channel.lastMessage);
      items.push({
        kind: "group",
        id: `channel-${channel.id}`,
        channelKey: channel.id,
        channel,
        hasActivity,
        sortTime: hasActivity ? toTimestamp(channel.updatedAt) : 0,
      });
    }

    const filtered = items.filter((item) => {
      if (listFilter) {
        return prefs.lists[item.channelKey] === listFilter;
      }
      if (filterTab === "unread") {
        return prefs.unreadIds.includes(item.channelKey);
      }
      if (filterTab === "favourites") {
        return prefs.favourites.includes(item.channelKey);
      }
      if (filterTab === "groups") {
        return item.kind === "group";
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (a.hasActivity !== b.hasActivity) return a.hasActivity ? -1 : 1;
      if (a.sortTime !== b.sortTime) return b.sortTime - a.sortTime;
      const nameA = a.kind === "dm" ? a.person.displayName : a.channel.name;
      const nameB = b.kind === "dm" ? b.person.displayName : b.channel.name;
      return nameA.localeCompare(nameB);
    });
  }, [
    channels,
    people,
    currentUserId,
    q,
    filterTab,
    listFilter,
    prefs.lists,
    prefs.unreadIds,
    prefs.favourites,
  ]);

  const toggleSelectKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  if (channelsLoading && peopleLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <span className="loader" />
      </div>
    );
  }

  if (channelsError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <p className="text-sm text-destructive">Failed to load chats.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetchChannels()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="thin-scrollbar flex flex-1 flex-col overflow-y-auto px-2 py-2">
        <div className="space-y-0.5">
          {combinedItems.map((item) => {
            const isMuted = isChatMuted(prefs.mutedUntil, item.channelKey);
            const isFav = prefs.favourites.includes(item.channelKey);
            const isUnread = prefs.unreadIds.includes(item.channelKey);
            const isChecked = selectedKeys.includes(item.channelKey);
            const menuOpen = openRowMenuId === item.id;

            const renderRowMenu = () => (
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative ml-1 shrink-0"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenRowMenuId((prev) =>
                      prev === item.id ? null : item.id
                    )
                  }
                  aria-label="Chat options"
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-wa-icon opacity-0 transition hover:bg-black/10 group-hover:opacity-100 dark:hover:bg-white/10",
                    menuOpen && "opacity-100"
                  )}
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-7 z-40 w-44 origin-top-right animate-menu-in rounded-xl border border-wa-divider bg-popover py-1 text-xs text-popover-foreground shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        const added = toggleFavourite(item.channelKey);
                        toast.success(
                          added
                            ? "Added to favourites"
                            : "Removed from favourites"
                        );
                        setOpenRowMenuId(null);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                    >
                      <Heart
                        className={cn(
                          "h-3.5 w-3.5",
                          isFav
                            ? "fill-rose-500 text-rose-500"
                            : "text-wa-icon"
                        )}
                      />
                      <span>
                        {isFav ? "Remove favourite" : "Add to favourites"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMute(item.channelKey, isMuted ? 0 : "always");
                        toast.success(
                          isMuted ? "Notifications unmuted" : "Chat muted"
                        );
                        setOpenRowMenuId(null);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                    >
                      <BellOff className="h-3.5 w-3.5 text-wa-icon" />
                      <span>{isMuted ? "Unmute" : "Mute"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        toggleUnread(item.channelKey);
                        setOpenRowMenuId(null);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                    >
                      <MailOpen className="h-3.5 w-3.5 text-wa-icon" />
                      <span>{isUnread ? "Mark as read" : "Mark unread"}</span>
                    </button>
                  </div>
                )}
              </div>
            );

            if (item.kind === "dm") {
              const { person, dm } = item;
              const isSelected = Boolean(dm && channelId === dm.id);
              const isOpening =
                startDmMutation.isPending &&
                startDmMutation.variables === person.uid;
              const isOnline = presence.onlineUserIds.includes(person.uid);
              const lastSeenIso =
                presence.lastSeenMap[person.uid] ?? person.lastSeenAt;
              const isTypingInDm = Boolean(
                dm &&
                  (typingMap[dm.id] ?? []).some((t) => t.userId === person.uid)
              );
              const initials = person.displayName.slice(0, 2).toUpperCase();
              const dmCall = dm
                ? activeCalls.find((call) => call.channelId === dm.id)
                : undefined;
              const dmTimeLabel = dm?.lastMessage
                ? formatChatListTime(dm.updatedAt, dm.lastMessageTime)
                : "";
              const dmTimeTitle = dm?.lastMessage
                ? formatChatListFullTime(dm.updatedAt, dm.lastMessageTime)
                : "";
              const dmPreviewText = getChannelPreviewText(dm);
              const dmLastFromMe = Boolean(
                dm?.lastMessage &&
                  !dm.lastMessage.startsWith("Missed ") &&
                  isSentByMe(dm.lastSenderId, dm.lastSenderName)
              );

              return (
                <div
                  key={item.id}
                  onMouseLeave={() => {
                    if (menuOpen) setOpenRowMenuId(null);
                  }}
                  onClick={() => {
                    if (selectMode) {
                      toggleSelectKey(item.channelKey);
                      return;
                    }
                    markRead(item.channelKey);
                    if (dm) {
                      dispatch(
                        setActiveChannel({ channelId: dm.id, openMobile: true })
                      );
                    } else {
                      startDmMutation.mutate(person.uid);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      if (selectMode) toggleSelectKey(item.channelKey);
                      else if (dm) {
                        markRead(item.channelKey);
                        dispatch(
                          setActiveChannel({
                            channelId: dm.id,
                            openMobile: true,
                          })
                        );
                      } else startDmMutation.mutate(person.uid);
                    }
                  }}
                  className={cn(
                    "group flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-wa-hover",
                    isSelected && !selectMode && "bg-wa-active hover:bg-wa-active",
                    selectMode && isChecked && "bg-wa-green/12"
                  )}
                >
                  {selectMode && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelectKey(item.channelKey)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${person.displayName}`}
                      className="h-4 w-4 shrink-0 accent-wa-green"
                    />
                  )}
                  <div className="relative shrink-0">
                    <Avatar className="h-10 w-10 border border-wa-divider">
                      <AvatarImage
                        src={person.photoURL || "/user.png"}
                        alt={person.displayName}
                      />
                      <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    {isOnline && (
                      <span
                        aria-label="Online"
                        className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-wa-sidebar bg-wa-badge"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-[14.5px] font-medium text-foreground">
                        <span className="truncate">{person.displayName}</span>
                        {dmCall && (
                          <span className="shrink-0 rounded bg-wa-green px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            CALL
                          </span>
                        )}
                      </p>
                      <div className="flex shrink-0 items-center gap-1">
                        {isFav && (
                          <Heart className="h-3 w-3 shrink-0 fill-rose-500 text-rose-500" />
                        )}
                        {isMuted && (
                          <BellOff className="h-3 w-3 shrink-0 text-wa-bubble-meta" />
                        )}
                        {dmTimeLabel && (
                          <span
                            title={dmTimeTitle}
                            className={cn(
                              "shrink-0 text-[11px]",
                              isUnread
                                ? "font-semibold text-wa-green"
                                : "text-wa-bubble-meta"
                            )}
                          >
                            {dmTimeLabel}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="flex min-w-0 items-center gap-1 truncate text-[12.5px] text-muted-foreground">
                        {isTypingInDm ? (
                          <span className="font-medium text-wa-green">
                            typing...
                          </span>
                        ) : dm?.lastMessage ? (
                          dm.lastMessage.startsWith("Missed ") ? (
                            <span className="flex items-center gap-1 truncate text-destructive">
                              {dm.lastMessage.includes("voice") ? (
                                <PhoneMissed className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Video className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span className="truncate">{dmPreviewText}</span>
                            </span>
                          ) : (
                            <span className="flex min-w-0 items-center gap-1 truncate">
                              {dmLastFromMe && (
                                <CheckCheck
                                  aria-label={isOnline ? "Delivered" : "Sent"}
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0",
                                    isOnline
                                      ? "text-wa-tick"
                                      : "text-wa-bubble-meta"
                                  )}
                                />
                              )}
                              <span className="truncate">{dmPreviewText}</span>
                            </span>
                          )
                        ) : (
                          <span
                            className={cn(
                              "truncate",
                              isOnline && "text-wa-green"
                            )}
                          >
                            {formatLastSeen(lastSeenIso, isOnline)}
                          </span>
                        )}
                      </p>
                      <div className="flex items-center">
                        {isUnread && (
                          <span className="h-2.5 w-2.5 rounded-full bg-wa-badge" />
                        )}
                        {!selectMode && renderRowMenu()}
                      </div>
                    </div>
                  </div>

                  {isOpening && (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-wa-green" />
                  )}
                </div>
              );
            }

            const c = item.channel;
            const isSelected = channelId === c.id;
            const channelTypers = typingMap[c.id] ?? [];
            const channelCall = activeCalls.find(
              (call) => call.channelId === c.id
            );
            const channelTimeLabel = c.lastMessage
              ? formatChatListTime(c.updatedAt, c.lastMessageTime)
              : "";
            const channelTimeTitle = c.lastMessage
              ? formatChatListFullTime(c.updatedAt, c.lastMessageTime)
              : "";
            const channelPreviewText = getChannelPreviewText(c);
            const channelLastFromMe = Boolean(
              c.lastMessage &&
                !c.lastMessage.startsWith("Missed ") &&
                isSentByMe(c.lastSenderId, c.lastSenderName)
            );

            return (
              <div
                key={item.id}
                onMouseLeave={() => {
                  if (menuOpen) setOpenRowMenuId(null);
                }}
                onClick={() => {
                  if (selectMode) {
                    toggleSelectKey(item.channelKey);
                    return;
                  }
                  markRead(item.channelKey);
                  dispatch(
                    setActiveChannel({ channelId: c.id, openMobile: true })
                  );
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    if (selectMode) toggleSelectKey(item.channelKey);
                    else {
                      markRead(item.channelKey);
                      dispatch(
                        setActiveChannel({ channelId: c.id, openMobile: true })
                      );
                    }
                  }
                }}
                className={cn(
                  "group flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-wa-hover",
                  isSelected && !selectMode && "bg-wa-active hover:bg-wa-active",
                  selectMode && isChecked && "bg-wa-green/12"
                )}
              >
                {selectMode && (
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleSelectKey(item.channelKey)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Select ${c.name}`}
                    className="h-4 w-4 shrink-0 accent-wa-green"
                  />
                )}
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: c.color }}
                >
                  <ChannelIcon icon={c.icon} className="h-4.5 w-4.5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <p className="flex min-w-0 items-center gap-1.5 truncate text-[14.5px] font-medium text-foreground">
                      <span className="truncate">{c.name}</span>
                      {channelCall && (
                        <span
                          className={cn(
                            "shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-white",
                            channelCall.mode === "stream"
                              ? "bg-rose-600"
                              : "bg-wa-green"
                          )}
                        >
                          {channelCall.mode === "stream" ? "LIVE" : "CALL"}
                        </span>
                      )}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      {isFav && (
                        <Heart className="h-3 w-3 shrink-0 fill-rose-500 text-rose-500" />
                      )}
                      {isMuted && (
                        <BellOff className="h-3 w-3 shrink-0 text-wa-bubble-meta" />
                      )}
                      {channelTimeLabel && (
                        <span
                          title={channelTimeTitle}
                          className={cn(
                            "shrink-0 text-[11px]",
                            isUnread
                              ? "font-semibold text-wa-green"
                              : "text-wa-bubble-meta"
                          )}
                        >
                          {channelTimeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="flex min-w-0 items-center gap-1 truncate text-[12.5px] text-muted-foreground">
                      {channelTypers.length > 0 ? (
                        <span className="truncate font-medium text-wa-green">
                          {channelTypers.length === 1
                            ? `${channelTypers[0]!.userName} is typing...`
                            : `${channelTypers.length} people typing...`}
                        </span>
                      ) : c.lastMessage ? (
                        c.lastMessage.startsWith("Missed ") ? (
                          <span className="flex items-center gap-1 truncate text-destructive">
                            <Video className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{c.lastMessage}</span>
                          </span>
                        ) : (
                          <span className="flex min-w-0 items-center gap-1 truncate">
                            {channelLastFromMe && (
                              <CheckCheck
                                aria-label="Sent"
                                className="h-3.5 w-3.5 shrink-0 text-wa-tick"
                              />
                            )}
                            <span className="truncate">
                              {channelLastFromMe ? "You" : c.lastSenderName}:{" "}
                              {channelPreviewText}
                            </span>
                          </span>
                        )
                      ) : (
                        <span className="truncate">{c.description}</span>
                      )}
                    </p>
                    <div className="flex items-center gap-1">
                      {isUnread ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-wa-badge" />
                      ) : (
                        c.messageCount > 0 && (
                          <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-wa-panel px-1 text-[10px] font-medium text-muted-foreground">
                            {c.messageCount}
                          </span>
                        )
                      )}
                      {!selectMode && renderRowMenu()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {combinedItems.length === 0 && (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">
              {filterTab === "favourites"
                ? "No favourites yet. Hover any chat and add it to favourites."
                : filterTab === "unread"
                  ? "All caught up! No unread chats."
                  : listFilter
                    ? `No chats in ${listFilter}.`
                    : q
                      ? "No matching people or groups"
                      : "No chats yet."}
            </p>
          )}
        </div>
      </div>

      {/* Bulk Select Chats Action Bar */}
      {selectMode && (
        <div className="flex animate-slide-up items-center justify-between gap-2 border-t border-wa-divider bg-wa-panel px-3 py-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedKeys([]);
                onExitSelectMode?.();
              }}
              aria-label="Cancel selection"
              className="flex h-7 w-7 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="font-medium text-foreground">
              {selectedKeys.length} selected
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={selectedKeys.length === 0}
              onClick={() => {
                setFavouritesBulk(selectedKeys, true);
                toast.success("Added to favourites");
                setSelectedKeys([]);
                onExitSelectMode?.();
              }}
              className="inline-flex items-center gap-1 rounded-full bg-wa-green px-2.5 py-1 font-medium text-white hover:bg-wa-teal disabled:opacity-45"
            >
              <Heart className="h-3 w-3 fill-white" />
              <span>Favourite</span>
            </button>
            <button
              type="button"
              disabled={selectedKeys.length === 0}
              onClick={() => {
                for (const k of selectedKeys) markRead(k);
                toast.success("Marked as read");
                setSelectedKeys([]);
                onExitSelectMode?.();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-wa-divider bg-wa-sidebar px-2.5 py-1 font-medium text-foreground hover:bg-wa-hover disabled:opacity-45"
            >
              <CheckCheck className="h-3 w-3" />
              <span>Read</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
