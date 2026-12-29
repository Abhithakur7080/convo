"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Clapperboard,
  Heart,
  Loader2,
  MessageCircle,
  Plus,
  SendHorizontal,
  Share2,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import {
  useAddReelCommentMutation,
  useCreateReelMutation,
  useDeleteReelMutation,
  useReelsQuery,
  useToggleReelLikeMutation,
} from "@/hooks/useSocial";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ReelItem } from "@/types";

const ReelsView = () => {
  const { user } = useAuthContext();
  const { data: reels = [], isLoading } = useReelsQuery();
  const createMutation = useCreateReelMutation();
  const likeMutation = useToggleReelLikeMutation();
  const commentMutation = useAddReelCommentMutation();
  const deleteMutation = useDeleteReelMutation();

  const [muted, setMuted] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [activeCommentsReelId, setActiveCommentsReelId] = useState<
    string | null
  >(null);
  const [commentText, setCommentText] = useState("");

  const activeCommentsReel: ReelItem | null =
    reels.find((r) => r.id === activeCommentsReelId) ?? null;

  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : ""),
    [file]
  );

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleUpload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) {
      toast.error("Select a photo or short video (MP4/WebM)");
      return;
    }

    try {
      await createMutation.mutateAsync({ file, caption: caption.trim() });
      setFile(null);
      setCaption("");
      if (fileRef.current) fileRef.current.value = "";
      setUploadOpen(false);
    } catch {
      // Handled by hook.
    }
  };

  const handleAddComment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeCommentsReel || !commentText.trim()) return;
    try {
      await commentMutation.mutateAsync({
        reelId: activeCommentsReel.id,
        text: commentText.trim(),
      });
      setCommentText("");
    } catch {
      // Handled by hook.
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-black text-white">
      {/* Top overlay bar */}
      <header className="z-20 flex h-[56px] shrink-0 items-center justify-between border-b border-white/10 bg-[#111b21]/90 px-4 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <Clapperboard className="h-5 w-5 text-wa-green" />
          <h1 className="text-lg font-bold">Reels</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? "Unmute videos" : "Mute videos"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <Button
            type="button"
            size="sm"
            onClick={() => setUploadOpen(true)}
            className="bg-wa-green text-white hover:bg-wa-teal"
          >
            <Plus className="h-4 w-4" />
            <span>Create Reel</span>
          </Button>
        </div>
      </header>

      {/* Vertical snap-scroll feed */}
      {isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <span className="loader" />
        </div>
      ) : reels.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-wa-green/15 text-wa-green">
            <Clapperboard className="h-10 w-10" />
          </div>
          <h2 className="text-2xl font-light">No reels yet</h2>
          <p className="max-w-sm text-sm text-white/65">
            Upload a short MP4/WebM video or photo reel to share with everyone.
          </p>
          <Button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="mt-2 bg-wa-green text-white hover:bg-wa-teal"
          >
            <Plus className="h-4 w-4" />
            <span>Create first reel</span>
          </Button>
        </div>
      ) : (
        <div className="thin-scrollbar flex-1 snap-y snap-mandatory overflow-y-auto">
          {reels.map((reel) => {
            const isLiked = user?.uid ? reel.likedBy.includes(user.uid) : false;
            const isMine = user?.uid === reel.authorId;

            return (
              <article
                key={reel.id}
                className="relative flex h-[calc(100dvh-112px)] w-full snap-center items-center justify-center bg-black sm:h-[calc(100dvh-56px)]"
              >
                <div className="relative h-full w-full max-w-[440px] overflow-hidden bg-[#0b141a] sm:my-2 sm:h-[calc(100%-16px)] sm:rounded-2xl sm:border sm:border-white/10">
                  {reel.mediaType === "video" ? (
                    <video
                      src={reel.mediaUrl}
                      autoPlay
                      loop
                      muted={muted}
                      playsInline
                      controls={false}
                      onClick={(e) => {
                        const v = e.currentTarget;
                        if (v.paused) void v.play();
                        else v.pause();
                      }}
                      className="h-full w-full cursor-pointer object-cover"
                    />
                  ) : (
                    <img
                      src={reel.mediaUrl}
                      alt={reel.caption || "Reel"}
                      className="h-full w-full object-cover"
                    />
                  )}

                  {/* Bottom gradient + caption */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-16 pr-16">
                    <div className="mb-1.5 flex items-center gap-2">
                      <Avatar className="h-8 w-8 border border-white/40">
                        <AvatarImage
                          src={reel.authorPhoto || "/user.png"}
                          alt={reel.authorName}
                        />
                        <AvatarFallback>
                          {reel.authorName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-semibold">
                        {reel.authorName}
                      </span>
                    </div>
                    {reel.caption && (
                      <p className="text-sm leading-snug text-white/95">
                        {reel.caption}
                      </p>
                    )}
                  </div>

                  {/* Right action bar */}
                  <div className="absolute bottom-5 right-3 flex flex-col items-center gap-4">
                    <button
                      type="button"
                      onClick={() => likeMutation.mutate(reel.id)}
                      className="flex flex-col items-center gap-1"
                      aria-label="Like reel"
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur transition",
                          isLiked && "text-rose-500"
                        )}
                      >
                        <Heart
                          className="h-5 w-5"
                          fill={isLiked ? "currentColor" : "none"}
                        />
                      </span>
                      <span className="text-xs font-medium">
                        {reel.likedBy.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveCommentsReelId(reel.id)}
                      className="flex flex-col items-center gap-1"
                      aria-label="Open comments"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur transition hover:bg-white/20">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-medium">
                        {reel.comments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          window.location.href
                        );
                        toast.success("Reels link copied!");
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur transition hover:bg-white/20"
                      aria-label="Share reel"
                    >
                      <Share2 className="h-5 w-5" />
                    </button>

                    {isMine && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(reel.id)}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur transition hover:bg-destructive"
                        aria-label="Delete reel"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Reel Modal */}
      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setUploadOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <form
            onSubmit={(e) => void handleUpload(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md animate-scale-up-center rounded-xl border border-wa-divider bg-card p-5 text-foreground shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Create Reel</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label
                htmlFor="reel-file-input"
                className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-wa-green/50 bg-wa-panel/50 p-3 text-center transition hover:border-wa-green"
              >
                {previewUrl ? (
                  file?.type.startsWith("video/") ? (
                    <video
                      src={previewUrl}
                      controls
                      className="max-h-56 rounded-lg"
                    />
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Reel preview"
                      className="max-h-56 rounded-lg object-contain"
                    />
                  )
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Clapperboard className="h-8 w-8 text-wa-green" />
                    <span className="text-sm font-medium">
                      Upload photo or video (MP4/WebM)
                    </span>
                    <span className="text-xs">Images up to 5 MB &bull; Video up to 25 MB</span>
                  </div>
                )}
              </label>
              <input
                ref={fileRef}
                id="reel-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />

              <Input
                type="text"
                value={caption}
                maxLength={300}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a caption..."
                className="bg-wa-panel/50"
              />

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setUploadOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-wa-green text-white hover:bg-wa-teal"
                >
                  {createMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>
                    {createMutation.isPending ? "Publishing..." : "Publish"}
                  </span>
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Comments Drawer */}
      {activeCommentsReel && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveCommentsReelId(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-wa-divider bg-card text-foreground shadow-2xl sm:h-[520px] sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-wa-divider px-4 py-3">
              <h3 className="text-sm font-semibold">
                Comments ({activeCommentsReel.comments.length})
              </h3>
              <button
                type="button"
                onClick={() => setActiveCommentsReelId(null)}
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="thin-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
              {activeCommentsReel.comments.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No comments yet. Be the first!
                </p>
              ) : (
                activeCommentsReel.comments.map((cmt) => (
                  <div key={cmt.id} className="flex gap-2.5">
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarImage
                        src={cmt.authorPhoto || "/user.png"}
                        alt={cmt.authorName}
                      />
                      <AvatarFallback>
                        {cmt.authorName.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 rounded-lg bg-wa-panel px-3 py-2">
                      <p className="text-xs font-semibold text-foreground">
                        {cmt.authorName}
                      </p>
                      <p className="mt-0.5 break-words text-sm text-foreground/90">
                        {cmt.text}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => void handleAddComment(e)}
              className="flex gap-2 border-t border-wa-divider p-3"
            >
              <Input
                type="text"
                value={commentText}
                maxLength={300}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="bg-wa-panel/50"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!commentText.trim() || commentMutation.isPending}
                className="shrink-0 bg-wa-green text-white hover:bg-wa-teal"
              >
                <SendHorizontal className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReelsView;
