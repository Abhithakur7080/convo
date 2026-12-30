"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ban,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Forward,
  Lock,
  Pencil,
  Phone,
  PhoneMissed,
  Radio,
  Reply,
  Smile,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { usePeopleQuery } from "@/hooks/useSocial";
import { decryptImageToObjectUrl } from "@/lib/e2ee";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { ChatMessage, MessageReplyPreview } from "@/types";

const SENDER_COLORS = [
  "#0284c7",
  "#7c3aed",
  "#d97706",
  "#e11d48",
  "#0d9488",
  "#2563eb",
  "#c026d3",
  "#059669",
];

const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

function getSenderColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SENDER_COLORS[hash % SENDER_COLORS.length] ?? "#008069";
}

// Safely linkify URLs (http/https/www) and phone numbers without dangerouslySetInnerHTML.
const LINK_OR_PHONE_REGEX =
  /((?:https?:\/\/|www\.)[^\s<]+)|(\+?\d[\d\s().-]{6,}\d)/gi;

// WhatsApp inline formatting: ```code```, `mono`, *bold*, _italic_, ~strike~
const INLINE_FORMAT_REGEX =
  /(`[^`\n]+`)|(\*(?=[^\s*])[^*\n]+(?<=[^\s*])\*)|(_(?=[^\s_])[^_\n]+(?<=[^\s_])_)|(~(?=[^\s~])[^~\n]+(?<=[^\s~])~)/g;

function renderLinksAndPhones(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  LINK_OR_PHONE_REGEX.lastIndex = 0;

  while ((match = LINK_OR_PHONE_REGEX.exec(text)) !== null) {
    const start = match.index;
    const raw = match[0];

    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    if (match[1]) {
      // Trim trailing sentence punctuation from URLs.
      const trimmed = raw.replace(/[.,!?;:)\]]+$/, "");
      const trailing = raw.slice(trimmed.length);
      const href = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

      parts.push(
        <a
          key={`${keyPrefix}-url-${start}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="break-all text-sky-600 underline decoration-sky-500/50 underline-offset-2 hover:text-sky-700 dark:text-sky-400"
        >
          {trimmed}
        </a>
      );
      if (trailing) parts.push(trailing);
    } else if (match[2]) {
      const digits = raw.replace(/\D/g, "");
      if (digits.length >= 7 && digits.length <= 15) {
        const telHref = raw.trim().startsWith("+") ? `+${digits}` : digits;
        parts.push(
          <a
            key={`${keyPrefix}-tel-${start}`}
            href={`tel:${telHref}`}
            onClick={(e) => e.stopPropagation()}
            className="text-wa-teal underline decoration-wa-green/50 underline-offset-2 hover:opacity-80 dark:text-[#7de2b8]"
          >
            {raw}
          </a>
        );
      } else {
        parts.push(raw);
      }
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function renderInlineFormatting(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_FORMAT_REGEX.lastIndex = 0;

  while ((match = INLINE_FORMAT_REGEX.exec(text)) !== null) {
    const start = match.index;
    const raw = match[0];

    if (start > lastIndex) {
      parts.push(
        ...renderLinksAndPhones(text.slice(lastIndex, start), `${keyPrefix}-p${start}`)
      );
    }

    if (match[1]) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${start}`}
          className="rounded bg-black/8 px-1 py-0.5 font-mono text-[0.9em] dark:bg-white/12"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      parts.push(
        <strong key={`${keyPrefix}-b-${start}`} className="font-bold">
          {renderInlineFormatting(raw.slice(1, -1), `${keyPrefix}-b${start}`)}
        </strong>
      );
    } else if (match[3]) {
      parts.push(
        <em key={`${keyPrefix}-i-${start}`} className="italic">
          {renderInlineFormatting(raw.slice(1, -1), `${keyPrefix}-i${start}`)}
        </em>
      );
    } else if (match[4]) {
      parts.push(
        <del key={`${keyPrefix}-s-${start}`} className="line-through opacity-80">
          {renderInlineFormatting(raw.slice(1, -1), `${keyPrefix}-s${start}`)}
        </del>
      );
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    parts.push(
      ...renderLinksAndPhones(text.slice(lastIndex), `${keyPrefix}-end`)
    );
  }

  return parts;
}

function renderRichMessageText(text: string): React.ReactNode[] {
  const blocks = text.split(/(```[\s\S]*?```)/g);
  const nodes: React.ReactNode[] = [];

  blocks.forEach((block, bi) => {
    if (!block) return;

    // Fenced monospace block ```...```
    if (block.startsWith("```") && block.endsWith("```") && block.length >= 6) {
      const codeContent = block.slice(3, -3).replace(/^\n|\n$/g, "");
      nodes.push(
        <pre
          key={`pre-${bi}`}
          className="my-1 overflow-x-auto rounded-md bg-black/8 px-2.5 py-1.5 font-mono text-[12.5px] leading-relaxed dark:bg-white/10"
        >
          <code>{codeContent}</code>
        </pre>
      );
      return;
    }

    const lines = block.split("\n");
    lines.forEach((line, li) => {
      const key = `b${bi}-l${li}`;
      const isQuote = /^>\s+/.test(line);
      const bulletMatch = line.match(/^([-*])\s+(.*)$/);
      const numberMatch = line.match(/^(\d+)\.\s+(.*)$/);

      if (isQuote) {
        nodes.push(
          <span
            key={key}
            className="my-0.5 block border-l-2 border-wa-green/70 pl-2 text-muted-foreground"
          >
            {renderInlineFormatting(line.replace(/^>\s+/, ""), key)}
          </span>
        );
      } else if (bulletMatch) {
        nodes.push(
          <span key={key} className="block pl-3">
            <span className="mr-1.5 inline-block text-wa-green">•</span>
            {renderInlineFormatting(bulletMatch[2] ?? "", key)}
          </span>
        );
      } else if (numberMatch) {
        nodes.push(
          <span key={key} className="block pl-1">
            <span className="mr-1.5 font-medium text-wa-teal dark:text-[#7de2b8]">
              {numberMatch[1]}.
            </span>
            {renderInlineFormatting(numberMatch[2] ?? "", key)}
          </span>
        );
      } else {
        nodes.push(...renderInlineFormatting(line, key));
        if (li < lines.length - 1) {
          nodes.push(<br key={`${key}-br`} />);
        }
      }
    });
  });

  return nodes;
}

interface MessageProps {
  message: ChatMessage;
  decryptedText: string | null;
  failedDecrypt?: boolean;
  keyB64: string;
  showTail?: boolean;
  selectMode?: boolean;
  selected?: boolean;
  isStarred?: boolean;
  onToggleSelect?: (messageId: string) => void;
  onToggleStar?: (payload: {
    id: string;
    senderName: string;
    text: string;
    time: string;
  }) => void;
  onReply?: (preview: MessageReplyPreview) => void;
  onEdit?: (payload: { id: string; text: string }) => void;
  onForward?: (text: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
  onDelete?: (messageId: string) => void;
  onCallAgain?: (mode: "audio" | "video" | "stream", isDm: boolean) => void;
}

const formatCallDuration = (seconds?: number): string => {
  if (!seconds || seconds <= 0) return "";
  if (seconds < 60) return `${seconds} sec`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins} min ${secs} sec` : `${mins} min`;
};

const Message = ({
  message,
  decryptedText,
  failedDecrypt = false,
  keyB64,
  showTail = true,
  selectMode = false,
  selected = false,
  isStarred = false,
  onToggleSelect,
  onToggleStar,
  onReply,
  onEdit,
  onForward,
  onReact,
  onDelete,
  onCallAgain,
}: MessageProps) => {
  const { user } = useAuthContext();
  const { data: people = [] } = usePeopleQuery();
  const isOwner = message.senderId === user?.uid;
  const isPending = message.id.startsWith("temp-");
  const isDeleted = Boolean(message.deleted);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const rowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !reactOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setReactOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setReactOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, reactOpen]);
  const [decryptedImgUrl, setDecryptedImgUrl] = useState<string>("");
  const [imgDecryptFailed, setImgDecryptFailed] = useState(false);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const isVideoMessage = Boolean(message.imgMime?.startsWith("video/"));

  const isEncryptedImage = Boolean(
    !isDeleted && message.img && message.imgIv && keyB64
  );

  useEffect(() => {
    if (!isEncryptedImage || !message.img || !message.imgIv || !keyB64) {
      return;
    }

    let active = true;
    let objectUrl = "";

    void decryptImageToObjectUrl(
      message.img,
      message.imgIv,
      message.imgMime || "image/png",
      keyB64
    ).then((url) => {
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      if (url) {
        objectUrl = url;
        setDecryptedImgUrl(url);
        setImgDecryptFailed(false);
      } else {
        setDecryptedImgUrl("");
        setImgDecryptFailed(true);
      }
    });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isEncryptedImage, message.img, message.imgIv, message.imgMime, keyB64]);

  const senderColor = getSenderColor(message.senderId);
  const initials = (message.senderName || "G").slice(0, 2).toUpperCase();
  const displayImageUrl = isEncryptedImage ? decryptedImgUrl : message.img;
  const displayText = decryptedText ?? "";

  const reactionEntries = Object.entries(message.reactions ?? {}).filter(
    ([, users]) => users.length > 0
  );

  const totalReactionCount = reactionEntries.reduce(
    (sum, [, uids]) => sum + uids.length,
    0
  );

  const groupedReactionsMap = new Map<
    string,
    { uid: string; name: string; photo: string; emojis: string[] }
  >();
  for (const [emoji, uids] of reactionEntries) {
    for (const uid of uids) {
      const existing = groupedReactionsMap.get(uid);
      if (existing) {
        if (!existing.emojis.includes(emoji)) {
          existing.emojis.push(emoji);
        }
        continue;
      }
      if (uid === user?.uid) {
        groupedReactionsMap.set(uid, {
          uid,
          name: "You",
          photo: user.photoURL || "/user.png",
          emojis: [emoji],
        });
      } else {
        const person = people.find((p) => p.uid === uid);
        groupedReactionsMap.set(uid, {
          uid,
          name: person?.displayName || "Member",
          photo: person?.photoURL || "/user.png",
          emojis: [emoji],
        });
      }
    }
  }
  const reactionUsers = Array.from(groupedReactionsMap.values());

  const renderReactionPills = () =>
    reactionEntries.length > 0 ? (
      <div
        className={cn(
          "group/rxn absolute -bottom-4 z-10 flex flex-wrap gap-1 hover:z-50",
          isOwner ? "right-2" : "left-2"
        )}
      >
        <div
          role="tooltip"
          className={cn(
            "pointer-events-none invisible absolute bottom-full z-50 mb-1.5 min-w-[168px] max-w-[230px] rounded-xl border border-wa-divider bg-popover p-2 text-xs text-popover-foreground opacity-0 shadow-xl transition-opacity duration-150 group-hover/rxn:visible group-hover/rxn:opacity-100",
            isOwner ? "right-0" : "left-0"
          )}
        >
          <p className="mb-1.5 border-b border-wa-divider pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Reactions ({totalReactionCount})
          </p>
          <ul className="max-h-40 space-y-1.5 overflow-y-auto">
            {reactionUsers.map((item) => (
              <li
                key={item.uid}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Avatar className="h-4.5 w-4.5 shrink-0 border border-wa-divider">
                    <AvatarImage src={item.photo} alt={item.name} />
                    <AvatarFallback className="text-[8px] font-semibold">
                      {item.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate font-medium text-foreground">
                    {item.name}
                  </span>
                </div>
                <span className="flex shrink-0 items-center gap-0.5 text-sm leading-none">
                  {item.emojis.map((emoji) => (
                    <span key={emoji}>{emoji}</span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {reactionEntries.map(([emoji, users]) => {
          const reactedByMe = user?.uid ? users.includes(user.uid) : false;
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact?.(message.id, emoji)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] shadow-xs transition hover:scale-105",
                reactedByMe
                  ? "border-wa-green bg-card font-medium text-foreground ring-1 ring-wa-green/30"
                  : "border-wa-divider bg-card text-muted-foreground"
              )}
            >
              <span>{emoji}</span>
              {users.length > 1 && (
                <span className="text-[10px] font-semibold">
                  {users.length}
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  const canAct = !isPending && !isDeleted;

  // Dedicated WhatsApp-style in-chat call event bubble
  if (message.callEvent && !isDeleted) {
    const ev = message.callEvent;
    const isMissed = ev.status === "missed" || ev.status === "declined";
    const isActive = ev.status === "active";

    const title = isMissed
      ? ev.mode === "stream"
        ? "Missed live stream"
        : ev.isDm
          ? ev.mode === "video"
            ? "Missed video call"
            : "Missed voice call"
          : "Missed group call"
      : ev.mode === "stream"
        ? isActive
          ? "Live stream"
          : "Live stream ended"
        : ev.isDm
          ? ev.mode === "video"
            ? "Video call"
            : "Voice call"
          : ev.mode === "video"
            ? "Group video call"
            : "Group call";

    const subtitle = isActive
      ? ev.mode === "stream"
        ? "Tap to watch live"
        : ev.isDm
          ? isOwner
            ? "Calling..."
            : "Incoming call \u2022 Tap to answer"
          : `${ev.participantCount} joined \u2022 Tap to join`
      : isMissed
        ? ev.isDm
          ? ev.status === "declined"
            ? "Declined"
            : "Click to call back"
          : `${ev.invitedCount} invited`
        : ev.isDm
          ? ev.durationSec
            ? formatCallDuration(ev.durationSec)
            : "Ended"
          : ev.durationSec
            ? `${formatCallDuration(ev.durationSec)} \u2022 Call ended`
            : `${ev.participantCount} joined \u2022 Call ended`;

    return (
      <div
        ref={rowRef}
        className={cn(
          "group relative flex w-full animate-msg-in items-center gap-2",
          (menuOpen || reactOpen) && "z-30",
          isOwner ? "justify-end" : "justify-start",
          showTail ? "mt-2" : "mt-1",
          reactionEntries.length > 0 && "mb-3.5"
        )}
      >
        {/* Floating reaction button on left for outgoing */}
        {isOwner && canAct && (
          <button
            type="button"
            onClick={() => {
              setReactOpen((v) => !v);
              setMenuOpen(false);
            }}
            aria-label="React to call"
            className={cn(
              "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-wa-icon shadow-sm ring-1 ring-black/10 transition-all hover:scale-105 hover:text-foreground dark:bg-[#202c33]",
              reactOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            )}
          >
            <Smile className="h-[18px] w-[18px]" />
          </button>
        )}

        <div className="relative flex w-full max-w-[340px] flex-col">
          <div
            className={cn(
              "relative rounded-xl p-1.5 pb-1 shadow-[0_1px_1px_rgba(11,20,26,0.13)]",
              isOwner
                ? "bg-wa-bubble-out text-foreground"
                : "bg-wa-bubble-in text-foreground",
              showTail && isOwner && "rounded-tr-none wa-tail-out",
              showTail && !isOwner && "rounded-tl-none wa-tail-in"
            )}
          >
            {/* Subtle top-right chevron like WhatsApp */}
            {canAct && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setReactOpen(false);
                }}
                aria-label="Call options"
                className="absolute right-1.5 top-1.5 z-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-wa-icon opacity-75 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            )}

            {/* Quick Reaction Picker */}
            {reactOpen && canAct && (
              <div
                className={cn(
                  "absolute bottom-full z-40 pb-2",
                  isOwner ? "right-0" : "left-0"
                )}
              >
                <div
                  className={cn(
                    "flex animate-menu-in items-center gap-1 rounded-full border border-wa-divider bg-popover px-2 py-1.5 shadow-xl",
                    isOwner ? "origin-bottom-right" : "origin-bottom-left"
                  )}
                >
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact?.(message.id, emoji);
                        setReactOpen(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-lg transition hover:scale-125 hover:bg-wa-active"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dropdown Menu */}
            {menuOpen && canAct && (
              <div
                className={cn(
                  "absolute top-7 z-30 w-36 animate-menu-in overflow-hidden rounded-xl border border-wa-divider bg-popover py-1 text-xs text-popover-foreground shadow-xl",
                  isOwner ? "right-0 origin-top-right" : "left-0 origin-top-left"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    onCallAgain?.(ev.mode, ev.isDm);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                >
                  <Phone className="h-3.5 w-3.5 text-wa-icon" />
                  <span>{isActive ? "Join call" : "Call back"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReply?.({
                      id: message.id,
                      senderName: message.senderName,
                      text: title,
                    });
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                >
                  <Reply className="h-3.5 w-3.5 text-wa-icon" />
                  <span>Reply</span>
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete?.(message.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            )}

            {/* Inner rounded tinted call card */}
            <button
              type="button"
              onClick={() => onCallAgain?.(ev.mode, ev.isDm)}
              className="flex w-full items-center gap-3.5 rounded-lg bg-black/[0.045] px-3 py-3 text-left transition hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.09]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-xs dark:bg-[#2a3942]">
                {isMissed ? (
                  ev.mode === "video" || (!ev.isDm && ev.mode !== "stream") ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 6.5A2.5 2.5 0 0 1 5.5 4h8A2.5 2.5 0 0 1 16 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 17.5v-11Z"
                        fill="#f10035"
                      />
                      <path
                        d="M16 9.75 20.5 7v10L16 14.25v-4.5Z"
                        fill="#f10035"
                      />
                      <path
                        d="M11.6 9.4 7.7 13.3m0 0h3.1m-3.1 0v-3.1"
                        stroke="#fff"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : ev.mode === "stream" ? (
                    <Radio className="h-5 w-5 text-[#f10035]" />
                  ) : (
                    <PhoneMissed className="h-5 w-5 text-[#f10035]" />
                  )
                ) : ev.mode === "stream" ? (
                  <Radio
                    className={cn(
                      "h-5 w-5",
                      isActive ? "text-rose-600" : "text-wa-green"
                    )}
                  />
                ) : ev.mode === "video" ? (
                  <Video className="h-5 w-5 text-wa-green" />
                ) : (
                  <Phone className="h-5 w-5 text-wa-green" />
                )}
              </span>

              <div className="min-w-0 flex-1 pr-4">
                <p className="truncate text-[14.5px] font-medium leading-tight text-foreground">
                  {title}
                </p>
                <p className="mt-1 truncate text-[12.5px] text-muted-foreground">
                  {subtitle}
                </p>
              </div>
            </button>

            <div
              className={cn(
                "flex items-center justify-end px-1.5 pt-1",
                reactionEntries.length > 0 && "pb-2"
              )}
            >
              <span className="text-[11px] leading-none text-wa-bubble-meta">
                {message.time}
              </span>
            </div>
          </div>

          {/* Emoji Reaction Pills */}
          {renderReactionPills()}
        </div>

        {/* Floating reaction button on right for incoming (matches screenshot) */}
        {!isOwner && canAct && (
          <button
            type="button"
            onClick={() => {
              setReactOpen((v) => !v);
              setMenuOpen(false);
            }}
            aria-label="React to call"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-wa-icon opacity-95 shadow-sm ring-1 ring-black/10 transition-all hover:scale-105 hover:text-foreground dark:bg-[#202c33]"
          >
            <Smile className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
    );
  }

  const handleCopy = () => {
    if (!displayText) return;
    void navigator.clipboard?.writeText(displayText);
    toast.success("Message copied");
    setMenuOpen(false);
  };

  return (
    <>
      <div
        ref={rowRef}
        onClick={() => {
          if (selectMode && canAct) onToggleSelect?.(message.id);
        }}
        className={cn(
          "group relative flex w-full animate-msg-in items-start gap-2 rounded-lg transition-colors",
          (menuOpen || reactOpen) && "z-30",
          isOwner ? "justify-end" : "justify-start",
          showTail ? "mt-2" : "mt-0.5",
          reactionEntries.length > 0 && "mb-3",
          selectMode && canAct && "cursor-pointer px-1.5 py-0.5 hover:bg-wa-green/10",
          selectMode && selected && "bg-wa-green/15"
        )}
      >
        {selectMode && canAct && (
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect?.(message.id)}
            onClick={(e) => e.stopPropagation()}
            aria-label="Select message"
            className="mt-2 h-4 w-4 shrink-0 accent-wa-green"
          />
        )}
        {!isOwner && (
          <div className="w-7 shrink-0">
            {showTail && (
              <Avatar className="h-7 w-7 border border-black/10">
                {message.userImg && (
                  <AvatarImage src={message.userImg} alt={message.senderName} />
                )}
                <AvatarFallback
                  className="text-[10px] font-semibold text-white"
                  style={{ backgroundColor: senderColor }}
                >
                  {initials}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        )}

        <div className="flex max-w-[85%] items-center gap-2 sm:max-w-[70%]">
          {/* Floating Smile reaction trigger outside left for outgoing */}
          {isOwner && canAct && (
            <button
              type="button"
              onClick={() => {
                setReactOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label="React to message"
              className={cn(
                "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-wa-icon shadow-sm ring-1 ring-black/10 transition-all hover:scale-105 hover:text-foreground dark:bg-[#202c33]",
                reactOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
            >
              <Smile className="h-[18px] w-[18px]" />
            </button>
          )}

          <div className="relative flex min-w-0 flex-col">
            <div
              className={cn(
                "relative rounded-lg px-2.5 pb-1.5 pt-1.5 pr-7 text-[14.2px] leading-[19px] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]",
                isOwner
                  ? "bg-wa-bubble-out text-foreground"
                  : "bg-wa-bubble-in text-foreground",
                showTail && isOwner && "rounded-tr-none wa-tail-out",
                showTail && !isOwner && "rounded-tl-none wa-tail-in"
              )}
            >
              {/* Top-right More chevron inside bubble with generous hit area */}
              {canAct && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((v) => !v);
                    setReactOpen(false);
                  }}
                  aria-label="Message options"
                  className={cn(
                    "absolute right-1 top-1 z-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-inherit text-wa-icon transition-all hover:bg-black/10 hover:text-foreground dark:hover:bg-white/10",
                    menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  )}
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              )}

            {/* Quick Reaction Picker */}
            {reactOpen && canAct && (
              <div
                className={cn(
                  "absolute bottom-full z-40 pb-2",
                  isOwner ? "right-0" : "left-0"
                )}
              >
                <div
                  className={cn(
                    "flex animate-menu-in items-center gap-1 rounded-full border border-wa-divider bg-popover px-2 py-1.5 shadow-xl",
                    isOwner ? "origin-bottom-right" : "origin-bottom-left"
                  )}
                >
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact?.(message.id, emoji);
                        setReactOpen(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-lg transition hover:scale-125 hover:bg-wa-active"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dropdown Context Menu */}
            {menuOpen && canAct && (
              <div
                className={cn(
                  "absolute top-7 z-30 w-36 animate-menu-in overflow-hidden rounded-xl border border-wa-divider bg-popover py-1 text-xs text-popover-foreground shadow-xl",
                  isOwner ? "right-0 origin-top-right" : "left-0 origin-top-left"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    onReply?.({
                      id: message.id,
                      senderName: message.senderName,
                      text: displayText || (message.img ? "Photo" : ""),
                      hasImage: Boolean(message.img),
                    });
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                >
                  <Reply className="h-3.5 w-3.5 text-wa-icon" />
                  <span>Reply</span>
                </button>

                {displayText && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                  >
                    <Copy className="h-3.5 w-3.5 text-wa-icon" />
                    <span>Copy</span>
                  </button>
                )}

                {displayText && onToggleStar && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleStar({
                        id: message.id,
                        senderName: message.senderName,
                        text: displayText,
                        time: message.time,
                      });
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                  >
                    <Star
                      className={cn(
                        "h-3.5 w-3.5",
                        isStarred
                          ? "fill-amber-400 text-amber-400"
                          : "text-wa-icon"
                      )}
                    />
                    <span>{isStarred ? "Unstar" : "Star"}</span>
                  </button>
                )}

                {displayText && (
                  <button
                    type="button"
                    onClick={() => {
                      onForward?.(displayText);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                  >
                    <Forward className="h-3.5 w-3.5 text-wa-icon" />
                    <span>Forward</span>
                  </button>
                )}

                {isOwner && displayText && !failedDecrypt && (
                  <button
                    type="button"
                    onClick={() => {
                      onEdit?.({ id: message.id, text: displayText });
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-wa-active"
                  >
                    <Pencil className="h-3.5 w-3.5 text-wa-icon" />
                    <span>Edit</span>
                  </button>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete?.(message.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            )}

            {/* Deleted Message Placeholder */}
            {isDeleted ? (
              <div className="flex items-end gap-2.5 pr-1">
                <p className="flex items-center gap-1.5 text-xs italic text-muted-foreground">
                  <Ban className="h-3.5 w-3.5 shrink-0" />
                  <span>This message was deleted</span>
                </p>
                <span className="text-[11px] leading-none text-wa-bubble-meta">
                  {message.time}
                </span>
              </div>
            ) : (
              <>
                {!isOwner && showTail && (
                  <p
                    className="mb-0.5 text-[12px] font-semibold leading-tight"
                    style={{ color: senderColor }}
                  >
                    {message.senderName}
                  </p>
                )}

                {message.forwarded && (
                  <p className="mb-1 flex items-center gap-1 text-[11px] italic text-muted-foreground">
                    <Forward className="h-3 w-3" />
                    <span>Forwarded</span>
                  </p>
                )}

                {message.replyTo && (
                  <div className="mb-1.5 rounded-md border-l-4 border-wa-green bg-black/5 px-2.5 py-1.5 text-left dark:bg-white/5">
                    <p className="text-[11px] font-semibold text-wa-teal dark:text-[#d9fdd3]">
                      {message.replyTo.senderName}
                    </p>
                    <p className="line-clamp-2 text-[12px] text-muted-foreground">
                      {message.replyTo.text || (message.replyTo.hasImage ? "Photo" : "")}
                    </p>
                  </div>
                )}

                {message.img &&
                  (imgDecryptFailed || mediaLoadError ? (
                    <div className="mb-1 flex items-center gap-1.5 rounded-md bg-black/5 px-3 py-2 text-xs italic text-muted-foreground dark:bg-white/5">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {imgDecryptFailed
                          ? `Encrypted ${isVideoMessage ? "video" : "photo"} (different room key)`
                          : `${isVideoMessage ? "Video" : "Photo"} unavailable`}
                      </span>
                    </div>
                  ) : displayImageUrl ? (
                    isVideoMessage ? (
                      <video
                        src={displayImageUrl}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => setMediaLoadError(true)}
                        className="mb-1 max-h-72 max-w-full rounded-md bg-black object-contain"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        className="mb-1 block overflow-hidden rounded-md"
                      >
                        <img
                          src={displayImageUrl}
                          alt="Shared photo"
                          onError={() => setMediaLoadError(true)}
                          className="max-h-72 max-w-full rounded-md object-cover transition hover:opacity-95"
                        />
                      </button>
                    )
                  ) : (
                    <div className="mb-1 h-40 w-56 animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
                  ))}

                <div className="flex flex-wrap items-end justify-end gap-x-2.5 pr-1">
                  {failedDecrypt ? (
                    <p className="flex items-center gap-1.5 text-left text-xs italic text-muted-foreground">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Encrypted message
                        {message.keyFingerprint
                          ? ` (code ${message.keyFingerprint})`
                          : ""}
                        . Enter room passphrase to read.
                      </span>
                    </p>
                  ) : (
                    displayText && (
                      <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-left">
                        {renderRichMessageText(displayText)}
                      </p>
                    )
                  )}
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 pt-1 text-[11px] leading-none text-wa-bubble-meta">
                    {isStarred && (
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    )}
                    {message.edited && (
                      <span className="text-[10px] italic">edited</span>
                    )}
                    <span>{message.time}</span>
                    {isOwner &&
                      (isPending ? (
                        <Check className="h-3.5 w-3.5 text-wa-bubble-meta" />
                      ) : (
                        <CheckCheck className="h-3.5 w-3.5 text-wa-tick" />
                      ))}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Emoji Reaction Pills */}
          {renderReactionPills()}
          </div>

          {/* Floating Smile reaction trigger outside right for incoming */}
          {!isOwner && canAct && (
            <button
              type="button"
              onClick={() => {
                setReactOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label="React to message"
              className={cn(
                "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-wa-icon shadow-sm ring-1 ring-black/10 transition-all hover:scale-105 hover:text-foreground dark:bg-[#202c33]",
                reactOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
            >
              <Smile className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
      </div>

      {lightboxOpen && displayImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/85 p-4 backdrop-blur-[2px]"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={displayImageUrl}
            alt="Full attachment preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
};

export default Message;
