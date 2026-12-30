"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Ban,
  BellOff,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronRight,
  Download,
  Flag,
  Heart,
  Info,
  Link2,
  ListFilter,
  Lock,
  MinusCircle,
  MoreVertical,
  Palette,
  Phone,
  Radio,
  Search as SearchIcon,
  Timer,
  UserPlus,
  Video,
  X,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import Messages from "./Messages";
import Input2 from "./Input2";
import ChannelIcon from "@/components/ChannelIcon";
import ConvoLogo from "@/components/ConvoLogo";
import KeyManagerModal from "@/components/KeyManagerModal";
import ForwardMessageModal from "@/components/ForwardMessageModal";
import {
  ChatThemeModal,
  ConfirmActionModal,
  DisappearingModal,
  ReportModal,
  ScheduleCallModal,
} from "@/components/ChatMenuModals";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { chatSelector, closeChat, closeMobileChat } from "@/redux/chatSlice";
import {
  useChannelsQuery,
  useClearChatMutation,
  useReportMutation,
  useSendMessageMutation,
  useSetDisappearingMutation,
  useToggleBlockMutation,
} from "@/hooks/useForum";
import { usePresenceQuery, useTypingMapQuery } from "@/hooks/usePresence";
import { usePeopleQuery } from "@/hooks/useSocial";
import { useChannelKey } from "@/hooks/useChannelKey";
import {
  isChatMuted,
  useChatPrefs,
  type ChatListTag,
} from "@/hooks/useChatPrefs";
import { formatLastSeen } from "@/lib/presence-utils";
import { useCall } from "@/components/CallProvider";
import { useAuthContext } from "@/config/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, generateMeetCode } from "@/lib/utils";
import type { MessageReplyPreview } from "@/types";

const LIST_OPTIONS: { value: ChatListTag; label: string }[] = [
  { value: "Friends", label: "Friends" },
  { value: "Work", label: "Work" },
  { value: "Family", label: "Family" },
  { value: "", label: "None" },
];

const formatNow = (): string => {
  const d = new Date();
  let hour = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minutes < 10 ? `0${minutes}` : minutes} ${ampm}`;
};

const Chat = () => {
  const { channelId, mobileChatOpen } = useAppSelector(chatSelector);
  const { data: channels = [] } = useChannelsQuery();
  const { data: presence } = usePresenceQuery();
  const { data: typingMap } = useTypingMapQuery();
  const { data: people = [] } = usePeopleQuery();
  const { activeCalls, currentCall, startCall, joinCall } = useCall();
  const onlineCount = Math.max(1, presence.onlineCount);
  const { user } = useAuthContext();
  const dispatch = useAppDispatch();

  const {
    prefs,
    setMute,
    toggleFavourite,
    setChatList,
    setChatTheme,
    setChatPattern,
    setChatWallpaper,
  } = useChatPrefs();
  const clearChatMutation = useClearChatMutation();
  const setDisappearingMutation = useSetDisappearingMutation();
  const toggleBlockMutation = useToggleBlockMutation();
  const reportMutation = useReportMutation();
  const sendMessageMutation = useSendMessageMutation();

  const activeChannel = channelId
    ? channels.find((c) => c.id === channelId) ?? null
    : null;
  const activeChannelId = activeChannel?.id ?? "";
  const isDm = activeChannel?.type === "dm";
  const dmPeer =
    isDm && activeChannel?.participants
      ? people.find(
          (p) =>
            activeChannel.participants!.includes(p.uid) && p.uid !== user?.uid
        ) ?? null
      : null;
  const activeChannelName = isDm
    ? dmPeer?.displayName ?? activeChannel?.name ?? "Direct Message"
    : activeChannel?.name ?? "General";

  const isPeerBlocked = Boolean(
    isDm && dmPeer && user?.blockedUserIds?.includes(dmPeer.uid)
  );
  const isMuted = activeChannelId
    ? isChatMuted(prefs.mutedUntil, activeChannelId)
    : false;
  const isFavourite = activeChannelId
    ? prefs.favourites.includes(activeChannelId)
    : false;
  const currentListTag: ChatListTag = activeChannelId
    ? prefs.lists[activeChannelId] ?? ""
    : "";
  const currentTheme = activeChannelId
    ? prefs.themes[activeChannelId] ?? prefs.defaults.theme
    : prefs.defaults.theme;
  const currentPattern = activeChannelId
    ? prefs.patterns[activeChannelId] ?? prefs.defaults.pattern
    : prefs.defaults.pattern;
  const currentWallpaper = activeChannelId
    ? prefs.wallpapers[activeChannelId] ?? prefs.defaults.wallpaper
    : prefs.defaults.wallpaper;

  const channelCall = activeChannelId
    ? activeCalls.find((c) => c.channelId === activeChannelId)
    : undefined;

  const activeTypers = activeChannelId ? typingMap[activeChannelId] ?? [] : [];
  const isDmPeerOnline = Boolean(
    dmPeer && presence.onlineUserIds.includes(dmPeer.uid)
  );
  const dmPeerLastSeen = dmPeer
    ? presence.lastSeenMap[dmPeer.uid] ?? dmPeer.lastSeenAt
    : undefined;
  const typingSummary =
    activeTypers.length === 1
      ? isDm
        ? "typing..."
        : `${activeTypers[0]!.userName} is typing...`
      : activeTypers.length > 1
        ? `${activeTypers.map((t) => t.userName).join(", ")} are typing...`
        : null;

  const {
    keyInfo,
    setPassphrase,
    rotateRandomKey,
    resetToDefaultKey,
  } = useChannelKey(activeChannelId || "general");

  const [searchOpen, setSearchOpen] = useState(false);
  const [inChatQuery, setInChatQuery] = useState("");
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [subMenu, setSubMenu] = useState<"mute" | "list" | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [disappearingOpen, setDisappearingOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [replyState, setReplyState] = useState<{
    channelId: string;
    preview: MessageReplyPreview;
  } | null>(null);
  const [editState, setEditState] = useState<{
    channelId: string;
    id: string;
    text: string;
  } | null>(null);
  const [forwardingText, setForwardingText] = useState<string | null>(null);

  const exportFnRef = useRef<(() => string) | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const handleExportReady = useCallback((fn: () => string) => {
    exportFnRef.current = fn;
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
        setSubMenu(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [moreOpen]);

  const replyingTo =
    replyState?.channelId === activeChannelId ? replyState.preview : null;
  const editingMessage =
    editState?.channelId === activeChannelId
      ? { id: editState.id, text: editState.text }
      : null;

  const groupMembers =
    activeChannel?.type === "dm" && activeChannel.participants
      ? people.filter((p) => activeChannel.participants!.includes(p.uid))
      : people;

  const closeMenu = () => {
    setMoreOpen(false);
    setSubMenu(null);
  };

  const handleExportChat = () => {
    const content = exportFnRef.current?.() ?? "";
    const safeName = activeChannelName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const header = `Convo chat export: ${activeChannelName}\nExported: ${new Date().toLocaleString()}\n\n`;
    const blob = new Blob([header + (content || "(No messages)")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `convo-${safeName || "chat"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Chat exported");
    closeMenu();
  };

  const handleSendCallLink = () => {
    if (!user || !keyInfo || !activeChannelId) return;
    const code = generateMeetCode();
    const link = `${window.location.origin}/calls?code=${code}`;
    void navigator.clipboard?.writeText(link);
    sendMessageMutation.mutate({
      channelId: activeChannelId,
      senderId: user.uid,
      senderName: user.displayName,
      userImg: user.photoURL,
      text: `Join my call: ${link}\nCode: ${code}`,
      time: formatNow(),
      keyB64: keyInfo.keyB64,
      keyFingerprint: keyInfo.fingerprint,
    });
    toast.success(`Call link copied (${code})`);
    closeMenu();
  };

  const handleScheduleCall = (payload: {
    title: string;
    dateTime: string;
    mode: "audio" | "video";
  }) => {
    if (!user || !keyInfo || !activeChannelId) return;
    const when = new Date(payload.dateTime).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const modeLabel = payload.mode === "video" ? "Video call" : "Voice call";
    sendMessageMutation.mutate({
      channelId: activeChannelId,
      senderId: user.uid,
      senderName: user.displayName,
      userImg: user.photoURL,
      text: `Scheduled ${modeLabel}: ${payload.title}\nWhen: ${when}`,
      time: formatNow(),
      keyB64: keyInfo.keyB64,
      keyFingerprint: keyInfo.fingerprint,
    });
    toast.success("Scheduled call invite sent");
  };

  const handleNewGroupCall = () => {
    const targetGroup = !isDm
      ? activeChannel
      : channels.find((c) => c.type !== "dm") ?? null;
    if (!targetGroup) {
      toast.error("No group room available");
      return;
    }
    void startCall({
      channelId: targetGroup.id,
      roomName: targetGroup.name,
      mode: "video",
      isDm: false,
    });
    closeMenu();
  };

  if (!activeChannel) {
    return (
      <section className="hidden h-full min-w-0 flex-1 animate-fade-in flex-col items-center justify-center bg-wa-panel/50 p-8 text-center sm:flex">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-wa-green/12">
          <ConvoLogo size={52} variant="badge" />
        </div>
        <h2 className="text-2xl font-semibold text-foreground">Convo</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Select a chat or group from the left to start messaging, calling, and
          sharing updates.
        </p>
      </section>
    );
  }

  return (
    <>
      <section
        className={cn(
          "h-full min-w-0 flex-1 flex-col sm:flex",
          mobileChatOpen ? "flex w-full" : "hidden"
        )}
      >
        <header className="relative z-30 flex h-[60px] shrink-0 items-center justify-between border-b border-wa-divider bg-wa-panel px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setInChatQuery("");
                dispatch(closeMobileChat());
              }}
              aria-label="Back to channels"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active sm:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            {isDm && dmPeer ? (
              <div className="relative shrink-0">
                <Avatar className="h-10 w-10 border border-wa-divider">
                  <AvatarImage
                    src={dmPeer.photoURL || "/user.png"}
                    alt={dmPeer.displayName}
                  />
                  <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                    {dmPeer.displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {isDmPeerOnline && (
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-wa-panel bg-wa-badge" />
                )}
              </div>
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: activeChannel.color ?? "#00a884" }}
              >
                <ChannelIcon
                  icon={activeChannel.icon ?? "hash"}
                  className="h-5 w-5"
                />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[15px] font-semibold leading-tight text-foreground">
                  {activeChannelName}
                </h2>
                {isMuted && (
                  <BellOff className="h-3.5 w-3.5 shrink-0 text-wa-icon" />
                )}
                {isFavourite && (
                  <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" />
                )}
                {currentListTag && (
                  <span className="hidden rounded-full bg-wa-green/15 px-2 py-0.5 text-[10px] font-semibold text-wa-teal dark:text-[#d9fdd3] sm:inline">
                    {currentListTag}
                  </span>
                )}
              </div>
              <p
                className={cn(
                  "truncate text-[12px]",
                  typingSummary || (isDm && isDmPeerOnline)
                    ? "font-medium text-wa-green"
                    : "text-muted-foreground"
                )}
              >
                {typingSummary
                  ? typingSummary
                  : isDm
                    ? formatLastSeen(dmPeerLastSeen, isDmPeerOnline)
                    : `${onlineCount} online${
                        activeChannel.description
                          ? ` \u2022 ${activeChannel.description}`
                          : ""
                      }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              title={isDm ? "Audio call" : "Group voice call"}
              aria-label="Audio call"
              onClick={() =>
                void startCall({
                  channelId: activeChannelId,
                  roomName: activeChannelName,
                  mode: "audio",
                  isDm,
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active hover:text-wa-green"
            >
              <Phone className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              title={isDm ? "Video call" : "Group video call"}
              aria-label="Video call"
              onClick={() =>
                void startCall({
                  channelId: activeChannelId,
                  roomName: activeChannelName,
                  mode: "video",
                  isDm,
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active hover:text-wa-green"
            >
              <Video className="h-[19px] w-[19px]" />
            </button>

            {!isDm && (
              <button
                type="button"
                title="Go live (stream)"
                aria-label="Go live stream"
                onClick={() =>
                  void startCall({
                    channelId: activeChannelId,
                    roomName: activeChannelName,
                    mode: "stream",
                    isDm,
                  })
                }
                className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-rose-500/15 hover:text-rose-500"
              >
                <Radio className="h-[18px] w-[18px]" />
              </button>
            )}

            <button
              type="button"
              title="Search messages"
              aria-label="Search messages"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                if (searchOpen) setInChatQuery("");
              }}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active",
                searchOpen && "bg-wa-active text-wa-green"
              )}
            >
              <SearchIcon className="h-[18px] w-[18px]" />
            </button>

            {/* ⋮ More Menu (WhatsApp Desktop parity) */}
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                title="More options"
                aria-label="More options"
                onClick={() => {
                  setMoreOpen((prev) => !prev);
                  setSubMenu(null);
                }}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active",
                  moreOpen && "bg-wa-active text-foreground"
                )}
              >
                <MoreVertical className="h-[19px] w-[19px]" />
              </button>

              {moreOpen && (
                <div
                  onMouseLeave={() => setSubMenu(null)}
                  className="absolute right-0 top-11 z-50 w-60 origin-top-right animate-menu-in overflow-visible rounded-xl border border-wa-divider bg-popover py-1 text-[13.5px] text-popover-foreground shadow-2xl"
                >
                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setInfoOpen((v) => !v);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Info className="h-4 w-4 text-wa-icon" />
                    <span>{isDm ? "Contact info" : "Group info"}</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setSearchOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <SearchIcon className="h-4 w-4 text-wa-icon" />
                    <span>Search</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setSelectMode(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <CheckSquare className="h-4 w-4 text-wa-icon" />
                    <span>Select messages</span>
                  </button>

                  {/* Mute notifications hover flyout submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => setSubMenu("mute")}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSubMenu((s) => (s === "mute" ? null : "mute"))
                      }
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-4 py-1.5 text-left hover:bg-wa-active",
                        subMenu === "mute" && "bg-wa-active"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <BellOff className="h-4 w-4 text-wa-icon" />
                        <span>
                          {isMuted
                            ? "Unmute notifications"
                            : "Mute notifications"}
                        </span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-wa-icon" />
                    </button>
                    {subMenu === "mute" && (
                      <div className="absolute right-full top-0 z-50 origin-top-right animate-menu-in pr-1.5">
                        <div className="w-44 rounded-xl border border-wa-divider bg-popover py-1.5 shadow-2xl">
                          {[
                            { label: "8 hours", ms: 8 * 60 * 60 * 1000 },
                            { label: "1 week", ms: 7 * 24 * 60 * 60 * 1000 },
                          ].map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                setMute(activeChannelId, opt.ms);
                                toast.success(`Muted for ${opt.label}`);
                                closeMenu();
                              }}
                              className="flex w-full items-center px-3.5 py-2 text-left text-[13px] hover:bg-wa-active"
                            >
                              {opt.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setMute(activeChannelId, "always");
                              toast.success("Notifications muted");
                              closeMenu();
                            }}
                            className="flex w-full items-center px-3.5 py-2 text-left text-[13px] hover:bg-wa-active"
                          >
                            Always
                          </button>
                          {isMuted && (
                            <button
                              type="button"
                              onClick={() => {
                                setMute(activeChannelId, 0);
                                toast.success("Notifications unmuted");
                                closeMenu();
                              }}
                              className="flex w-full items-center px-3.5 py-2 text-left text-[13px] font-medium text-wa-green hover:bg-wa-active"
                            >
                              Unmute
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setDisappearingOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Timer className="h-4 w-4 text-wa-icon" />
                    <span>Disappearing messages</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setThemeOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Palette className="h-4 w-4 text-wa-icon" />
                    <span>Chat theme</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      const added = toggleFavourite(activeChannelId);
                      toast.success(
                        added ? "Added to favourites" : "Removed from favourites"
                      );
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Heart
                      className={cn(
                        "h-4 w-4",
                        isFavourite
                          ? "fill-rose-500 text-rose-500"
                          : "text-wa-icon"
                      )}
                    />
                    <span>
                      {isFavourite
                        ? "Remove from favourites"
                        : "Add to favourites"}
                    </span>
                  </button>

                  {/* Change list hover flyout submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => setSubMenu("list")}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSubMenu((s) => (s === "list" ? null : "list"))
                      }
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-4 py-1.5 text-left hover:bg-wa-active",
                        subMenu === "list" && "bg-wa-active"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <ListFilter className="h-4 w-4 text-wa-icon" />
                        <span>Change list</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-wa-icon" />
                    </button>
                    {subMenu === "list" && (
                      <div className="absolute right-full top-0 z-50 origin-top-right animate-menu-in pr-1.5">
                        <div className="w-44 rounded-xl border border-wa-divider bg-popover py-1.5 shadow-2xl">
                          {LIST_OPTIONS.map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                setChatList(activeChannelId, opt.value);
                                toast.success(
                                  opt.value
                                    ? `Added to ${opt.label}`
                                    : "Removed from list"
                                );
                                closeMenu();
                              }}
                              className="flex w-full items-center justify-between px-3.5 py-2 text-left text-[13px] hover:bg-wa-active"
                            >
                              <span>{opt.label}</span>
                              {currentListTag === opt.value && (
                                <Check className="h-3.5 w-3.5 text-wa-green" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={handleExportChat}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Download className="h-4 w-4 text-wa-icon" />
                    <span>Export chat</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      dispatch(closeChat());
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <XCircle className="h-4 w-4 text-wa-icon" />
                    <span>Close chat</span>
                  </button>

                  <div className="my-1 border-t border-wa-divider" />

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={handleSendCallLink}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Link2 className="h-4 w-4 text-wa-icon" />
                    <span>Send call link</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setScheduleOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <CalendarClock className="h-4 w-4 text-wa-icon" />
                    <span>Schedule call</span>
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={handleNewGroupCall}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <UserPlus className="h-4 w-4 text-wa-icon" />
                    <span>New group call</span>
                  </button>

                  <div className="my-1 border-t border-wa-divider" />

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setReportOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                  >
                    <Flag className="h-4 w-4 text-wa-icon" />
                    <span>Report</span>
                  </button>

                  {isDm && dmPeer && (
                    <button
                      type="button"
                      onMouseEnter={() => setSubMenu(null)}
                      onClick={() => {
                        setBlockOpen(true);
                        closeMenu();
                      }}
                      className="flex w-full items-center gap-3 px-4 py-1.5 text-left hover:bg-wa-active"
                    >
                      <Ban className="h-4 w-4 text-wa-icon" />
                      <span>{isPeerBlocked ? "Unblock" : "Block"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onMouseEnter={() => setSubMenu(null)}
                    onClick={() => {
                      setClearOpen(true);
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-1.5 text-left text-destructive hover:bg-destructive/10"
                  >
                    <MinusCircle className="h-4 w-4" />
                    <span>Clear chat</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {channelCall &&
          currentCall?.callId !== channelCall.callId &&
          !(channelCall.isDm && channelCall.hostId === user?.uid) && (
            <div className="flex items-center justify-between gap-3 border-b border-wa-divider bg-wa-green/12 px-4 py-2">
              <div className="flex min-w-0 items-center gap-2 text-xs text-foreground">
                {channelCall.mode === "stream" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    LIVE
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-wa-badge" />
                )}
                <span className="truncate font-medium">
                  {channelCall.mode === "stream"
                    ? `${channelCall.hostName} is streaming live`
                    : channelCall.isDm
                      ? `Incoming ${channelCall.mode === "video" ? "video" : "voice"} call from ${channelCall.hostName}`
                      : `Group ${channelCall.mode} call (${channelCall.participants.length} joined)`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void joinCall(channelCall)}
                className="shrink-0 rounded-full bg-wa-green px-3 py-1 text-xs font-semibold text-white transition hover:bg-wa-teal"
              >
                {channelCall.mode === "stream"
                  ? "Watch live"
                  : channelCall.isDm
                    ? "Answer"
                    : "Join"}
              </button>
            </div>
          )}

        {searchOpen && (
          <div className="flex animate-slide-up items-center gap-2 border-b border-wa-divider bg-wa-sidebar px-4 py-2">
            <SearchIcon className="h-4 w-4 text-wa-icon" />
            <input
              type="text"
              autoFocus
              value={inChatQuery}
              onChange={(e) => setInChatQuery(e.target.value)}
              placeholder={`Search in ${activeChannelName}...`}
              className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => {
                setInChatQuery("");
                setSearchOpen(false);
              }}
              aria-label="Close message search"
              className="text-wa-icon hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <Messages
          channelId={activeChannelId}
          channelName={activeChannelName}
          keyInfo={keyInfo}
          chatTheme={currentTheme}
          chatPattern={currentPattern}
          chatWallpaper={currentWallpaper}
          disappearingSeconds={activeChannel.disappearingSeconds ?? 0}
          selectMode={selectMode}
          onExitSelectMode={() => setSelectMode(false)}
          onExportReady={handleExportReady}
          onOpenKeyModal={() => setKeyModalOpen(true)}
          onReply={(preview) => {
            setEditState(null);
            setReplyState({ channelId: activeChannelId, preview });
          }}
          onEdit={(payload) => {
            setReplyState(null);
            setEditState({ channelId: activeChannelId, ...payload });
          }}
          onForward={(txt) => setForwardingText(txt)}
          searchQuery={inChatQuery}
        />

        {isPeerBlocked && dmPeer ? (
          <div className="flex shrink-0 items-center justify-center gap-3 border-t border-wa-divider bg-wa-panel px-4 py-3 text-xs text-muted-foreground">
            <span>You blocked {dmPeer.displayName}.</span>
            <button
              type="button"
              onClick={() => toggleBlockMutation.mutate(dmPeer.uid)}
              className="font-semibold text-wa-green hover:underline"
            >
              Tap to unblock
            </button>
          </div>
        ) : (
          <Input2
            channelId={activeChannelId}
            keyInfo={keyInfo}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyState(null)}
            editingMessage={editingMessage}
            onCancelEdit={() => setEditState(null)}
          />
        )}
      </section>

      {infoOpen && (
        <aside className="hidden h-full w-[310px] shrink-0 animate-slide-in-right flex-col border-l border-wa-divider bg-wa-sidebar lg:flex">
          <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-wa-divider bg-wa-panel px-4">
            <h3 className="text-sm font-semibold text-foreground">
              {activeChannel.type === "dm" ? "Contact Info" : "Group Info"}
            </h3>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              aria-label="Close group info"
              className="text-wa-icon hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="thin-scrollbar flex-1 space-y-5 overflow-y-auto p-5">
            <div className="flex flex-col items-center text-center">
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full text-white shadow-sm"
                style={{ backgroundColor: activeChannel.color ?? "#00a884" }}
              >
                <ChannelIcon
                  icon={activeChannel.icon ?? "hash"}
                  className="h-9 w-9"
                />
              </div>
              <h4 className="mt-3 text-lg font-semibold text-foreground">
                {activeChannelName}
              </h4>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeChannel.description || "Encrypted discussion room"}
              </p>
              <p className="mt-2 rounded-full bg-wa-panel px-3 py-1 text-[11px] font-medium text-muted-foreground">
                {activeChannel.messageCount ?? 0} messages &bull;{" "}
                {groupMembers.length} member
                {groupMembers.length === 1 ? "" : "s"}
              </p>
            </div>

            <div className="rounded-xl border border-wa-divider bg-wa-panel/60 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Lock className="h-3.5 w-3.5 text-wa-green" />
                <span>Encryption</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                End-to-end encrypted &bull; Security code:{" "}
                <span className="font-mono text-foreground">
                  {keyInfo?.fingerprint ?? "----"}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setKeyModalOpen(true)}
                className="mt-2 text-xs font-medium text-wa-green hover:underline"
              >
                Manage key &amp; invite link
              </button>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Members ({groupMembers.length})
              </p>
              <div className="space-y-1.5">
                {groupMembers.map((member) => {
                  const isMemberOnline = presence.onlineUserIds.includes(
                    member.uid
                  );
                  const memberLastSeen =
                    presence.lastSeenMap[member.uid] ?? member.lastSeenAt;
                  return (
                    <div
                      key={member.uid}
                      className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-wa-hover"
                    >
                      <div className="relative shrink-0">
                        <Avatar className="h-9 w-9 border border-wa-divider">
                          <AvatarImage
                            src={member.photoURL || "/user.png"}
                            alt={member.displayName}
                          />
                          <AvatarFallback>
                            {member.displayName.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        {isMemberOnline && (
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-wa-sidebar bg-wa-badge" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {member.displayName}
                          {member.uid === user?.uid ? " (You)" : ""}
                        </p>
                        <p
                          className={cn(
                            "truncate text-[11px]",
                            isMemberOnline
                              ? "text-wa-green"
                              : "text-muted-foreground"
                          )}
                        >
                          {formatLastSeen(memberLastSeen, isMemberOnline)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      )}

      <KeyManagerModal
        open={keyModalOpen}
        onClose={() => setKeyModalOpen(false)}
        channelId={activeChannelId}
        channelName={activeChannelName}
        keyInfo={keyInfo}
        onSetPassphrase={setPassphrase}
        onGenerateRandomKey={rotateRandomKey}
        onResetDefault={resetToDefaultKey}
      />

      <ForwardMessageModal
        text={forwardingText}
        onClose={() => setForwardingText(null)}
      />

      <DisappearingModal
        open={disappearingOpen}
        currentSeconds={activeChannel.disappearingSeconds ?? 0}
        isPending={setDisappearingMutation.isPending}
        onSelect={(seconds) =>
          setDisappearingMutation.mutate({
            channelId: activeChannelId,
            disappearingSeconds: seconds,
          })
        }
        onClose={() => setDisappearingOpen(false)}
      />

      <ChatThemeModal
        open={themeOpen}
        currentTheme={currentTheme}
        currentPattern={currentPattern}
        currentWallpaper={currentWallpaper}
        onSelectTheme={(themeId) => setChatTheme(activeChannelId, themeId)}
        onSelectPattern={(patternId) =>
          setChatPattern(activeChannelId, patternId)
        }
        onSelectWallpaper={(wallpaperId) =>
          setChatWallpaper(activeChannelId, wallpaperId)
        }
        onClose={() => setThemeOpen(false)}
      />

      <ScheduleCallModal
        open={scheduleOpen}
        defaultTitle={`${activeChannelName} catch-up`}
        onSchedule={handleScheduleCall}
        onClose={() => setScheduleOpen(false)}
      />

      <ReportModal
        open={reportOpen}
        targetName={activeChannelName}
        isPending={reportMutation.isPending}
        onSubmit={(reason, details) =>
          reportMutation.mutate({
            targetType: isDm ? "user" : "channel",
            targetId: isDm && dmPeer ? dmPeer.uid : activeChannelId,
            targetName: activeChannelName,
            reason,
            details,
          })
        }
        onClose={() => setReportOpen(false)}
      />

      <ConfirmActionModal
        open={clearOpen}
        title="Clear this chat?"
        description="This will remove all messages in this conversation for everyone here."
        confirmLabel="Clear chat"
        destructive
        isPending={clearChatMutation.isPending}
        onConfirm={() => clearChatMutation.mutate(activeChannelId)}
        onClose={() => setClearOpen(false)}
      />

      {dmPeer && (
        <ConfirmActionModal
          open={blockOpen}
          title={
            isPeerBlocked
              ? `Unblock ${dmPeer.displayName}?`
              : `Block ${dmPeer.displayName}?`
          }
          description={
            isPeerBlocked
              ? "You will be able to exchange messages with this person again."
              : "Blocked contacts cannot send messages in your chat until you unblock them."
          }
          confirmLabel={isPeerBlocked ? "Unblock" : "Block"}
          destructive={!isPeerBlocked}
          isPending={toggleBlockMutation.isPending}
          onConfirm={() => toggleBlockMutation.mutate(dmPeer.uid)}
          onClose={() => setBlockOpen(false)}
        />
      )}
    </>
  );
};

export default Chat;
