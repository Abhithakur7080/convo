"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Forward, Lock, Timer, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import Message from "./Message";
import {
  useChannelMessages,
  useDeleteMessageMutation,
  useReactMessageMutation,
} from "@/hooks/useForum";
import { useAuthContext } from "@/config/AuthContext";
import { useTypingMapQuery } from "@/hooks/usePresence";
import { useCall } from "@/components/CallProvider";
import {
  ILLUSTRATED_WALLPAPERS,
  WALLPAPER_PATTERNS,
  getChatThemeConfig,
  useChatPrefs,
  type ChatThemeId,
  type IllustratedWallpaperId,
  type WallpaperPatternId,
} from "@/hooks/useChatPrefs";
import { useTheme } from "@/components/ThemeProvider";
import { decryptText, type ChannelKeyInfo } from "@/lib/e2ee";
import { cn } from "@/lib/utils";
import type { ChatMessage, MessageReplyPreview } from "@/types";

const EMPTY_MESSAGES: ChatMessage[] = [];

interface MessagesProps {
  channelId: string;
  channelName: string;
  keyInfo: ChannelKeyInfo | null;
  chatTheme?: ChatThemeId;
  chatPattern?: WallpaperPatternId;
  chatWallpaper?: IllustratedWallpaperId;
  disappearingSeconds?: number;
  selectMode?: boolean;
  onExitSelectMode?: () => void;
  onExportReady?: (fn: () => string) => void;
  onOpenKeyModal: () => void;
  onReply: (preview: MessageReplyPreview) => void;
  onEdit: (payload: { id: string; text: string }) => void;
  onForward: (text: string) => void;
  searchQuery?: string;
}

const formatDayLabel = (iso?: string): string => {
  if (!iso) return "Today";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Today";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
};

const Messages = ({
  channelId,
  channelName,
  keyInfo,
  chatTheme = "default",
  chatPattern = "doodles",
  chatWallpaper = "none",
  disappearingSeconds = 0,
  selectMode = false,
  onExitSelectMode,
  onExportReady,
  onOpenKeyModal,
  onReply,
  onEdit,
  onForward,
  searchQuery = "",
}: MessagesProps) => {
  const { user } = useAuthContext();
  const { data: messages = EMPTY_MESSAGES, isLoading } =
    useChannelMessages(channelId);
  const reactMutation = useReactMessageMutation();
  const deleteMutation = useDeleteMessageMutation();
  const { data: typingMap } = useTypingMapQuery();
  const { startCall } = useCall();
  const { prefs, toggleStarMessage } = useChatPrefs();
  const activeTypers = typingMap[channelId] ?? [];
  const lastMessageRef = useRef<HTMLDivElement | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, { text: string | null; keyB64: string; fingerprint: string; iv: string }>
  >({});

  const { theme: appTheme } = useTheme();
  const themeCfg = getChatThemeConfig(chatTheme);
  const patternClass =
    WALLPAPER_PATTERNS.find((p) => p.id === chatPattern)?.className ?? "";
  const wallpaperCfg = ILLUSTRATED_WALLPAPERS.find(
    (w) => w.id === chatWallpaper
  );
  const scopedThemeStyle =
    chatTheme === "default"
      ? undefined
      : ({
          "--wa-canvas":
            appTheme === "dark" ? themeCfg.darkCanvas : themeCfg.lightCanvas,
          "--wa-bubble-out":
            appTheme === "dark"
              ? themeCfg.darkBubbleOut
              : themeCfg.lightBubbleOut,
        } as React.CSSProperties);

  useEffect(() => {
    if (!onExportReady) return;
    onExportReady(() => {
      const lines = messages
        .filter((m) => !m.deleted)
        .map((m) => {
          const entry = decryptedMap[m.id];
          const text =
            m.encrypted && entry?.keyB64 === keyInfo?.keyB64 && entry?.iv === m.iv
              ? entry.text ?? "[Encrypted message]"
              : m.text || (m.img ? "[Photo]" : "");
          return `[${m.time}] ${m.senderName}: ${text}`;
        });
      return lines.join("\n");
    });
  }, [onExportReady, messages, decryptedMap, keyInfo?.keyB64]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getSelectedText = () =>
    messages
      .filter((m) => selectedIds.includes(m.id) && !m.deleted)
      .map((m) => {
        const entry = decryptedMap[m.id];
        return m.encrypted && entry?.keyB64 === keyInfo?.keyB64 && entry?.iv === m.iv
          ? entry.text ?? ""
          : m.text;
      })
      .filter(Boolean)
      .join("\n");

  const handleBulkCopy = () => {
    const text = getSelectedText();
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    toast.success(`Copied ${selectedIds.length} message(s)`);
    setSelectedIds([]);
    onExitSelectMode?.();
  };

  const handleBulkForward = () => {
    const text = getSelectedText();
    if (!text) return;
    onForward(text);
    setSelectedIds([]);
    onExitSelectMode?.();
  };

  const handleBulkDelete = () => {
    const ownIds = messages
      .filter(
        (m) =>
          selectedIds.includes(m.id) &&
          m.senderId === user?.uid &&
          !m.deleted
      )
      .map((m) => m.id);
    if (ownIds.length === 0) {
      toast.error("You can only delete your own messages");
      return;
    }
    for (const id of ownIds) {
      deleteMutation.mutate({ channelId, messageId: id });
    }
    setSelectedIds([]);
    onExitSelectMode?.();
  };

  useEffect(() => {
    if (!keyInfo) return;
    const encryptedMessages = messages.filter(
      (m) => !m.deleted && m.encrypted && m.ciphertext && m.iv
    );

    if (encryptedMessages.length === 0) {
      return;
    }

    let active = true;

    const run = async () => {
      const updates: Record<
        string,
        { text: string | null; keyB64: string; fingerprint: string; iv: string }
      > = {};
      for (const m of encryptedMessages) {
        const plain = await decryptText(
          m.ciphertext!,
          m.iv!,
          keyInfo.keyB64
        );
        updates[m.id] = {
          text: plain,
          keyB64: keyInfo.keyB64,
          fingerprint: m.keyFingerprint ?? "",
          iv: m.iv!,
        };
      }
      if (active) {
        setDecryptedMap((prev) => {
          const prevKeys = Object.keys(prev);
          const nextKeys = Object.keys(updates);
          if (
            prevKeys.length === nextKeys.length &&
            nextKeys.every(
              (id) =>
                prev[id]?.keyB64 === updates[id]?.keyB64 &&
                prev[id]?.text === updates[id]?.text &&
                prev[id]?.iv === updates[id]?.iv
            )
          ) {
            return prev;
          }
          return updates;
        });
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [messages, keyInfo]);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => {
      if (m.deleted) return false;
      const entry = decryptedMap[m.id];
      const decrypted =
        m.encrypted && entry?.keyB64 === keyInfo?.keyB64 && entry?.iv === m.iv
          ? entry.text ?? ""
          : m.text;
      return (
        decrypted.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q)
      );
    });
  }, [messages, searchQuery, decryptedMap, keyInfo]);

  useEffect(() => {
    if (!searchQuery.trim() && lastMessageRef.current) {
      lastMessageRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [visibleMessages.length, searchQuery]);

  if (isLoading) {
    return (
      <div className="wa-wallpaper flex flex-1 items-center justify-center">
        <span className="loader" />
      </div>
    );
  }

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
      style={scopedThemeStyle}
    >
      {wallpaperCfg && (
        <>
          <img
            src={wallpaperCfg.src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0",
              appTheme === "dark" ? "bg-[#0b141a]/40" : "bg-white/20"
            )}
          />
        </>
      )}
      <div
        className={cn(
          "thin-scrollbar relative z-10 flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3 transition-colors sm:px-[6%] lg:px-[10%]",
          !wallpaperCfg && "wa-wallpaper",
          !wallpaperCfg && patternClass
        )}
      >
        {disappearingSeconds > 0 && (
          <div className="mx-auto mb-1 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-xs dark:bg-[#182229]">
            <Timer className="h-3.5 w-3.5 text-wa-green" />
            <span>
              Disappearing messages:{" "}
              {disappearingSeconds === 86400
                ? "24 hours"
                : disappearingSeconds === 604800
                  ? "7 days"
                  : "90 days"}
            </span>
          </div>
        )}
        <button
        type="button"
        onClick={onOpenKeyModal}
        className="mx-auto mb-2 flex max-w-lg items-center gap-1.5 rounded-lg bg-[#ffeecd] px-3 py-1.5 text-center text-[11.5px] leading-snug text-[#54656f] shadow-xs transition hover:opacity-90 dark:bg-[#182229] dark:text-[#ffd279]"
      >
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>
          {keyInfo?.isCustom ? (
            <>
              Messages and photos in <strong>{channelName}</strong> are locked
              with a private passphrase (code{" "}
              <span className="font-mono">{keyInfo.fingerprint}</span>). Tap to
              share the invite link.
            </>
          ) : (
            <>
              Messages and photos are end-to-end encrypted. No one outside this
              chat can read them. Tap to learn more.
            </>
          )}
        </span>
      </button>

      {visibleMessages.map((m, i) => {
        const currentDay = formatDayLabel(m.createdAt);
        const prevDay =
          i > 0 ? formatDayLabel(visibleMessages[i - 1]?.createdAt) : null;
        const showDayDivider = i === 0 || currentDay !== prevDay;
        const prevSenderId = i > 0 ? visibleMessages[i - 1]?.senderId : null;
        const isFirstInGroup = showDayDivider || prevSenderId !== m.senderId;

        const decryptedEntry =
          !m.deleted && m.encrypted && m.ciphertext && m.iv
            ? decryptedMap[m.id]
            : undefined;
        const isCurrentKeyEntry =
          decryptedEntry &&
          decryptedEntry.keyB64 === keyInfo?.keyB64 &&
          decryptedEntry.iv === m.iv;

        const resolvedText =
          m.deleted
            ? ""
            : m.encrypted && m.ciphertext && m.iv
              ? isCurrentKeyEntry
                ? decryptedEntry.text
                : null
              : m.text;

        const failedDecrypt = Boolean(
          !m.deleted &&
            m.encrypted &&
            m.ciphertext &&
            m.iv &&
            isCurrentKeyEntry &&
            decryptedEntry.text === null
        );

        return (
          <div
            key={m.id}
            ref={i === visibleMessages.length - 1 ? lastMessageRef : null}
            className="flex flex-col"
          >
            {showDayDivider && (
              <div className="my-2 flex justify-center">
                <span className="rounded-lg bg-white/95 px-3 py-1 text-[11.5px] font-medium text-muted-foreground shadow-xs dark:bg-[#182229]">
                  {currentDay}
                </span>
              </div>
            )}
            <Message
              message={m}
              decryptedText={resolvedText}
              failedDecrypt={failedDecrypt}
              keyB64={keyInfo?.keyB64 ?? ""}
              showTail={isFirstInGroup}
              selectMode={selectMode}
              selected={selectedIds.includes(m.id)}
              isStarred={prefs.starred.some((s) => s.id === m.id)}
              onToggleSelect={toggleSelect}
              onToggleStar={(payload) => {
                const starred = toggleStarMessage({
                  ...payload,
                  channelId,
                  channelName,
                });
                toast.success(
                  starred ? "Message starred" : "Removed from starred"
                );
              }}
              onReply={onReply}
              onEdit={onEdit}
              onForward={onForward}
              onReact={(messageId, emoji) =>
                reactMutation.mutate({ channelId, messageId, emoji })
              }
              onDelete={(messageId) =>
                deleteMutation.mutate({ channelId, messageId })
              }
              onCallAgain={(mode, isDm) =>
                void startCall({
                  channelId,
                  roomName: channelName,
                  mode,
                  isDm,
                })
              }
            />
          </div>
        );
      })}

      {activeTypers.length > 0 && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="wa-tail-in inline-flex items-center gap-1.5 rounded-lg rounded-tl-none bg-wa-bubble-in px-3 py-2.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
            <span className="h-2 w-2 animate-bounce rounded-full bg-wa-green [animation-delay:-0.3s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-wa-green [animation-delay:-0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-wa-green" />
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">
            {activeTypers.length === 1
              ? `${activeTypers[0]!.userName} is typing...`
              : `${activeTypers.map((t) => t.userName).join(", ")} are typing...`}
          </span>
        </div>
      )}

      {visibleMessages.length === 0 && activeTypers.length === 0 && (
        <div className="my-auto flex justify-center">
          <span className="rounded-lg bg-white/90 px-4 py-2 text-xs text-muted-foreground shadow-xs dark:bg-[#182229]">
            {searchQuery.trim()
              ? "No messages match your search."
              : `No messages in ${channelName} yet. Say hello!`}
          </span>
        </div>
      )}
      </div>

      {selectMode && (
        <div className="relative z-10 flex animate-slide-up items-center justify-between gap-2 border-t border-wa-divider bg-wa-panel px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                onExitSelectMode?.();
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active"
              aria-label="Cancel selection"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="font-medium text-foreground">
              {selectedIds.length} selected
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleBulkCopy}
              className="inline-flex items-center gap-1 rounded-full border border-wa-divider bg-wa-sidebar px-3 py-1 font-medium text-foreground hover:bg-wa-hover disabled:opacity-45"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleBulkForward}
              className="inline-flex items-center gap-1 rounded-full border border-wa-divider bg-wa-sidebar px-3 py-1 font-medium text-foreground hover:bg-wa-hover disabled:opacity-45"
            >
              <Forward className="h-3.5 w-3.5" />
              <span>Forward</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleBulkDelete}
              className="inline-flex items-center gap-1 rounded-full bg-destructive px-3 py-1 font-medium text-white hover:opacity-90 disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
