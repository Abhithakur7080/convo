"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Check,
  ImagePlus,
  Loader2,
  Lock,
  Pencil,
  Reply,
  SendHorizontal,
  Smile,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { useEditMessageMutation, useSendMessageMutation } from "@/hooks/useForum";
import { useTypingEmitter } from "@/hooks/usePresence";
import type { ChannelKeyInfo } from "@/lib/e2ee";
import type { MessageReplyPreview } from "@/types";

const QUICK_EMOJIS = [
  "😀",
  "😂",
  "😍",
  "🥳",
  "😎",
  "🙏",
  "👍",
  "🔥",
  "❤️",
  "🎉",
  "✨",
  "👏",
  "😅",
  "🤝",
  "🚀",
  "💯",
  "☕",
  "🙌",
];

const convertToAMPM = (): string => {
  const currentTime = new Date();
  let hour = currentTime.getHours();
  const minutes = currentTime.getMinutes();
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minutes < 10 ? `0${minutes}` : minutes} ${ampm}`;
};

interface Input2Props {
  channelId: string;
  keyInfo: ChannelKeyInfo | null;
  replyingTo: MessageReplyPreview | null;
  onCancelReply: () => void;
  editingMessage: { id: string; text: string } | null;
  onCancelEdit: () => void;
}

const Input2 = ({
  channelId,
  keyInfo,
  replyingTo,
  onCancelReply,
  editingMessage,
  onCancelEdit,
}: Input2Props) => {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const { user } = useAuthContext();
  const sendMessageMutation = useSendMessageMutation();
  const editMessageMutation = useEditMessageMutation();
  const { notifyTyping, stopTyping } = useTypingEmitter(channelId);
  const lastEditIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (editingMessage && editingMessage.id !== lastEditIdRef.current) {
      lastEditIdRef.current = editingMessage.id;
      queueMicrotask(() => {
        setText(editingMessage.text);
        textInputRef.current?.focus();
      });
    } else if (!editingMessage && lastEditIdRef.current !== null) {
      lastEditIdRef.current = null;
    }
  }, [editingMessage]);

  const imagePreview = useMemo(
    () => (image ? URL.createObjectURL(image) : ""),
    [image]
  );
  const isVideoAttachment = Boolean(image?.type.startsWith("video/"));

  useEffect(() => {
    if (!imagePreview) return;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const handleSubmit = () => {
    if (!channelId || !user || !keyInfo) {
      if (!keyInfo) toast.error("Preparing chat security...");
      return;
    }

    if (editingMessage) {
      const cleaned = text.trim();
      if (!cleaned) {
        toast.error("Edited message cannot be empty");
        return;
      }
      editMessageMutation.mutate({
        channelId,
        messageId: editingMessage.id,
        text: cleaned,
        keyB64: keyInfo.keyB64,
      });
      setText("");
      stopTyping();
      onCancelEdit();
      return;
    }

    if (!text.trim() && !image) return;

    const currentText = text;
    const currentImage = image;
    const currentReply = replyingTo;

    setText("");
    setImage(null);
    setEmojiOpen(false);
    stopTyping();
    onCancelReply();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    sendMessageMutation.mutate({
      channelId,
      senderId: user.uid,
      senderName: user.displayName,
      userImg: user.photoURL,
      text: currentText,
      time: convertToAMPM(),
      keyB64: keyInfo.keyB64,
      keyFingerprint: keyInfo.fingerprint,
      replyTo: currentReply,
      image: currentImage,
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === "Escape") {
      if (editingMessage) {
        setText("");
        onCancelEdit();
      } else if (replyingTo) {
        onCancelReply();
      }
    }
  };

  const isBusy =
    sendMessageMutation.isPending || editMessageMutation.isPending;
  const canSend = Boolean((text.trim() || image) && keyInfo);

  return (
    <div className="relative shrink-0 bg-wa-panel px-2.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-4 sm:py-2">
      {emojiOpen && (
        <div className="absolute bottom-[68px] left-3 z-20 grid animate-menu-in origin-bottom-left grid-cols-6 gap-1 rounded-xl border border-wa-divider bg-popover p-2 shadow-xl">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                setText((prev) => prev + emoji);
                textInputRef.current?.focus();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-xl transition hover:bg-wa-active"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Reply quote bar */}
      {replyingTo && !editingMessage && (
        <div className="mb-2 flex animate-slide-up items-center gap-3 rounded-xl border border-wa-divider border-l-4 border-l-wa-green bg-wa-sidebar px-3 py-2 shadow-xs">
          <Reply className="h-4 w-4 shrink-0 text-wa-green" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-wa-teal dark:text-[#d9fdd3]">
              Replying to {replyingTo.senderName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {replyingTo.text || (replyingTo.hasImage ? "Photo" : "")}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="flex h-7 w-7 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Edit mode bar */}
      {editingMessage && (
        <div className="mb-2 flex animate-slide-up items-center gap-3 rounded-xl border border-wa-divider border-l-4 border-l-wa-green bg-wa-sidebar px-3 py-2 shadow-xs">
          <Pencil className="h-4 w-4 shrink-0 text-wa-green" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-wa-teal dark:text-[#d9fdd3]">
              Editing message
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {editingMessage.text}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setText("");
              onCancelEdit();
            }}
            aria-label="Cancel edit"
            className="flex h-7 w-7 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Selected media preview strip */}
      {imagePreview && !editingMessage && (
        <div className="mb-2 flex animate-slide-up items-center gap-3 rounded-xl border border-wa-divider bg-wa-sidebar p-2 shadow-xs">
          {isVideoAttachment ? (
            <video
              src={imagePreview}
              muted
              playsInline
              className="h-14 w-14 rounded-lg bg-black object-cover"
            />
          ) : (
            <img
              src={imagePreview}
              alt="Attachment preview"
              className="h-14 w-14 rounded-lg object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {image?.name}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-wa-teal dark:text-[#d9fdd3]">
              <Lock className="h-3 w-3" />
              Private &amp; encrypted {isVideoAttachment ? "video" : "photo"} ready to send
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setImage(null);
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            aria-label="Remove image"
            className="flex h-8 w-8 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active hover:text-destructive"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setEmojiOpen((prev) => !prev)}
          aria-label="Toggle emojis"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active"
        >
          <Smile className="h-[22px] w-[22px]" />
        </button>

        {!editingMessage && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              className="hidden"
              id="addFile1"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                if (!file) {
                  setImage(null);
                  return;
                }
                const isVideo = file.type.startsWith("video/");
                const maxBytes = isVideo ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
                if (file.size > maxBytes) {
                  toast.error(
                    isVideo
                      ? "Video must be 25 MB or smaller."
                      : "Image must be 5 MB or smaller."
                  );
                  e.target.value = "";
                  return;
                }
                setImage(file);
              }}
            />
            <label
              htmlFor="addFile1"
              title="Attach photo or video"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active"
            >
              <ImagePlus className="h-[21px] w-[21px]" />
            </label>
          </>
        )}

        <input
          ref={textInputRef}
          type="text"
          placeholder={
            editingMessage
              ? "Update your message..."
              : `Message as ${user?.displayName ?? "..."}`
          }
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            if (!editingMessage) {
              if (next.trim()) notifyTyping();
              else stopTyping();
            }
          }}
          onBlur={stopTyping}
          onKeyDown={handleKeyDown}
          className="h-[42px] min-w-0 flex-1 rounded-full bg-wa-sidebar px-4 text-[14.5px] text-foreground outline-none placeholder:text-muted-foreground"
        />

        <button
          type="button"
          disabled={!canSend || isBusy}
          onClick={handleSubmit}
          aria-label={editingMessage ? "Save edit" : "Send message"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wa-green text-white transition hover:bg-wa-teal disabled:opacity-45"
        >
          {isBusy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : editingMessage ? (
            <Check className="h-5 w-5" />
          ) : (
            <SendHorizontal className="h-[19px] w-[19px]" />
          )}
        </button>
      </div>
    </div>
  );
};

export default Input2;
