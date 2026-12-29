"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Eye,
  Loader2,
  Plus,
  Trash2,
  Type,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import {
  useCreateStatusMutation,
  useDeleteStatusMutation,
  useMarkStatusViewedMutation,
  useStatusesQuery,
} from "@/hooks/useSocial";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { StatusItem } from "@/types";

const BG_SWATCHES = [
  "#00a884",
  "#0284c7",
  "#7c3aed",
  "#d97706",
  "#e11d48",
  "#1e293b",
];

function formatRelative(iso: string): string {
  const diffMin = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  );
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  return `${diffH}h ago`;
}

const StatusView = () => {
  const { user } = useAuthContext();
  const { data: statuses = [], isLoading } = useStatusesQuery();
  const createMutation = useCreateStatusMutation();
  const markViewedMutation = useMarkStatusViewedMutation();
  const deleteMutation = useDeleteStatusMutation();

  const [composerOpen, setComposerOpen] = useState(false);
  const [kind, setKind] = useState<"text" | "image">("text");
  const [text, setText] = useState("");
  const [bgColor, setBgColor] = useState(BG_SWATCHES[0] ?? "#00a884");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [viewerItems, setViewerItems] = useState<StatusItem[] | null>(null);
  const [viewerIdx, setViewerIdx] = useState(0);

  const previewUrl = useMemo(
    () => (photoFile ? URL.createObjectURL(photoFile) : ""),
    [photoFile]
  );

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const grouped = useMemo(() => {
    const map = new Map<string, StatusItem[]>();
    for (const item of statuses) {
      const list = map.get(item.authorId) ?? [];
      list.push(item);
      map.set(item.authorId, list);
    }
    return Array.from(map.entries()).map(([authorId, items]) => ({
      authorId,
      authorName: items[0]?.authorName ?? "User",
      authorPhoto: items[0]?.authorPhoto ?? "/user.png",
      items: items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      hasUnread: items.some(
        (s) => user?.uid && !s.viewerIds.includes(user.uid)
      ),
    }));
  }, [statuses, user?.uid]);

  const myGroup = grouped.find((g) => g.authorId === user?.uid) ?? null;
  const otherGroups = grouped.filter((g) => g.authorId !== user?.uid);
  const currentViewerItem = viewerItems?.[viewerIdx] ?? null;

  useEffect(() => {
    if (!currentViewerItem || !user?.uid) return;
    if (!currentViewerItem.viewerIds.includes(user.uid)) {
      markViewedMutation.mutate(currentViewerItem.id);
    }
  }, [currentViewerItem, user?.uid, markViewedMutation]);

  useEffect(() => {
    if (!viewerItems) return;
    const timer = setTimeout(() => {
      if (viewerIdx < viewerItems.length - 1) {
        setViewerIdx((i) => i + 1);
      } else {
        setViewerItems(null);
      }
    }, 5000);
    return () => clearTimeout(timer);
  }, [viewerItems, viewerIdx]);

  const handleOpenGroup = (items: StatusItem[]) => {
    setViewerItems(items);
    setViewerIdx(0);
  };

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (kind === "text" && !text.trim()) {
      toast.error("Write something for your status");
      return;
    }
    if (kind === "image" && !photoFile) {
      toast.error("Choose a photo first");
      return;
    }

    try {
      await createMutation.mutateAsync({
        kind,
        text: text.trim(),
        bgColor,
        file: photoFile,
      });
      setText("");
      setPhotoFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setComposerOpen(false);
    } catch {
      // Handled by hook.
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-wa-sidebar sm:flex-row">
      {/* Left Status List */}
      <aside className="flex h-full w-full shrink-0 flex-col border-r border-wa-divider bg-wa-sidebar sm:w-[360px]">
        <div className="flex h-[60px] shrink-0 items-center justify-between px-4">
          <h1 className="text-[22px] font-bold text-foreground">Status</h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setKind("text");
                setComposerOpen(true);
              }}
              title="Text status"
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition hover:bg-wa-active"
            >
              <Type className="h-[19px] w-[19px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setKind("image");
                setComposerOpen(true);
              }}
              title="Photo status"
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition hover:bg-wa-active"
            >
              <Camera className="h-[19px] w-[19px]" />
            </button>
          </div>
        </div>

        {/* My Status row */}
        <div className="border-b border-wa-divider px-3 pb-3">
          <button
            type="button"
            onClick={() =>
              myGroup ? handleOpenGroup(myGroup.items) : setComposerOpen(true)
            }
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-wa-hover"
          >
            <div className="relative shrink-0">
              <div
                className={cn(
                  "rounded-full p-[2px]",
                  myGroup ? "bg-wa-green" : "bg-transparent"
                )}
              >
                <Avatar className="h-12 w-12 border-2 border-wa-sidebar">
                  <AvatarImage
                    src={user?.photoURL || "/user.png"}
                    alt={user?.displayName || "Me"}
                  />
                  <AvatarFallback>
                    {(user?.displayName ?? "U").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-wa-sidebar bg-wa-green text-white">
                <Plus className="h-3 w-3" />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium text-foreground">
                My status
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {myGroup
                  ? `${myGroup.items.length} update${myGroup.items.length > 1 ? "s" : ""} \u2022 ${formatRelative(myGroup.items[myGroup.items.length - 1]!.createdAt)}`
                  : "Click to add a 24h status update"}
              </p>
            </div>
          </button>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto px-3 py-3">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-wa-teal">
            Recent updates
          </p>

          {isLoading ? (
            <div className="flex justify-center py-8">
              <span className="loader" />
            </div>
          ) : otherGroups.length === 0 ? (
            <p className="px-2 py-4 text-xs text-muted-foreground">
              No status updates from others yet. Updates disappear after 24
              hours.
            </p>
          ) : (
            <div className="space-y-1">
              {otherGroups.map((group) => (
                <button
                  key={group.authorId}
                  type="button"
                  onClick={() => handleOpenGroup(group.items)}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-wa-hover"
                >
                  <div
                    className={cn(
                      "rounded-full p-[2.5px]",
                      group.hasUnread ? "bg-wa-green" : "bg-muted-foreground/40"
                    )}
                  >
                    <Avatar className="h-11 w-11 border-2 border-wa-sidebar">
                      <AvatarImage
                        src={group.authorPhoto || "/user.png"}
                        alt={group.authorName}
                      />
                      <AvatarFallback>
                        {group.authorName.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {group.authorName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelative(
                        group.items[group.items.length - 1]!.createdAt
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Right panel */}
      <section className="hidden flex-1 flex-col items-center justify-center bg-wa-panel/50 p-8 text-center sm:flex">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-wa-green/12 text-wa-green">
          <CircleDashed className="h-10 w-10" />
        </div>
        <h2 className="text-2xl font-light text-foreground">Share Status</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Share text thoughts or photos that disappear automatically after 24
          hours.
        </p>
        <div className="mt-5 flex gap-2">
          <Button
            type="button"
            onClick={() => {
              setKind("text");
              setComposerOpen(true);
            }}
            className="bg-wa-green text-white hover:bg-wa-teal"
          >
            <Type className="h-4 w-4" />
            <span>New text status</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setKind("image");
              setComposerOpen(true);
            }}
          >
            <Camera className="h-4 w-4" />
            <span>New photo status</span>
          </Button>
        </div>
      </section>

      {/* Composer modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setComposerOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <form
            onSubmit={(e) => void handleCreate(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md animate-scale-up-center overflow-hidden rounded-xl border border-wa-divider bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-wa-divider px-4 py-3">
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={kind === "text" ? "default" : "ghost"}
                  onClick={() => setKind("text")}
                  className={
                    kind === "text" ? "bg-wa-green text-white" : undefined
                  }
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Text</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={kind === "image" ? "default" : "ghost"}
                  onClick={() => setKind("image")}
                  className={
                    kind === "image" ? "bg-wa-green text-white" : undefined
                  }
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Photo</span>
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {kind === "text" ? (
              <div
                className="flex min-h-[260px] flex-col items-center justify-center p-6 transition-colors"
                style={{ backgroundColor: bgColor }}
              >
                <textarea
                  value={text}
                  maxLength={280}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type a status..."
                  rows={4}
                  autoFocus
                  className="w-full resize-none bg-transparent text-center text-2xl font-medium text-white outline-none placeholder:text-white/70"
                />
              </div>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 bg-black/90 p-4">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Status preview"
                    className="max-h-60 rounded-lg object-contain"
                  />
                ) : (
                  <label
                    htmlFor="status-photo-input"
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-white/40 px-8 py-10 text-white/80 hover:border-wa-green"
                  >
                    <Camera className="h-8 w-8" />
                    <span className="text-sm">Choose a photo (max 5 MB)</span>
                  </label>
                )}
                <input
                  ref={fileRef}
                  id="status-photo-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
                <input
                  type="text"
                  value={text}
                  maxLength={140}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Add a caption (optional)..."
                  className="w-full rounded-full bg-white/15 px-4 py-2 text-sm text-white outline-none placeholder:text-white/60"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 px-4 py-3">
              {kind === "text" ? (
                <div className="flex gap-1.5">
                  {BG_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setBgColor(swatch)}
                      className={cn(
                        "h-6 w-6 rounded-full border-2",
                        bgColor === swatch
                          ? "border-foreground scale-110"
                          : "border-transparent"
                      )}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              ) : (
                <label
                  htmlFor="status-photo-input"
                  className="cursor-pointer text-xs font-medium text-wa-green hover:underline"
                >
                  {photoFile ? "Change photo" : "Select photo"}
                </label>
              )}

              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="bg-wa-green text-white hover:bg-wa-teal"
              >
                {createMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>Post status</span>
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Full-screen Story Viewer */}
      {viewerItems && currentViewerItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 text-white"
        >
          {/* Progress bars */}
          <div className="absolute inset-x-4 top-3 flex gap-1">
            {viewerItems.map((s, idx) => (
              <div
                key={s.id}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
              >
                <div
                  className={cn(
                    "h-full rounded-full bg-white transition-all",
                    idx < viewerIdx && "w-full",
                    idx === viewerIdx && "w-full duration-[5000ms] ease-linear",
                    idx > viewerIdx && "w-0"
                  )}
                />
              </div>
            ))}
          </div>

          {/* Header */}
          <div className="absolute inset-x-4 top-7 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Avatar className="h-9 w-9 border border-white/30">
                <AvatarImage
                  src={currentViewerItem.authorPhoto || "/user.png"}
                  alt={currentViewerItem.authorName}
                />
                <AvatarFallback>
                  {currentViewerItem.authorName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">
                  {currentViewerItem.authorName}
                </p>
                <p className="text-[11px] text-white/70">
                  {formatRelative(currentViewerItem.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {currentViewerItem.authorId === user?.uid && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteMutation.mutateAsync(currentViewerItem.id);
                    const remaining = viewerItems.filter(
                      (s) => s.id !== currentViewerItem.id
                    );
                    if (remaining.length === 0) {
                      setViewerItems(null);
                    } else {
                      setViewerItems(remaining);
                      setViewerIdx(0);
                    }
                  }}
                  aria-label="Delete status"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewerItems(null)}
                aria-label="Close viewer"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Story Content */}
          <div
            className="flex h-[75vh] w-full max-w-lg flex-col items-center justify-center rounded-xl p-6"
            style={
              currentViewerItem.kind === "text"
                ? { backgroundColor: currentViewerItem.bgColor }
                : undefined
            }
          >
            {currentViewerItem.kind === "image" ? (
              <div className="flex flex-col items-center gap-4">
                <img
                  src={currentViewerItem.mediaUrl}
                  alt="Status"
                  className="max-h-[62vh] max-w-full rounded-lg object-contain"
                />
                {currentViewerItem.text && (
                  <p className="rounded-lg bg-black/50 px-4 py-2 text-center text-sm">
                    {currentViewerItem.text}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-center text-3xl font-medium leading-snug">
                {currentViewerItem.text}
              </p>
            )}
          </div>

          {/* Prev / Next arrows */}
          {viewerIdx > 0 && (
            <button
              type="button"
              onClick={() => setViewerIdx((i) => i - 1)}
              className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 hover:bg-white/30"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {viewerIdx < viewerItems.length - 1 && (
            <button
              type="button"
              onClick={() => setViewerIdx((i) => i + 1)}
              className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 hover:bg-white/30"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          {/* Views count footer */}
          <div className="absolute bottom-5 flex items-center gap-1.5 text-xs text-white/80">
            <Eye className="h-4 w-4" />
            <span>{currentViewerItem.viewerIds.length} views</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default StatusView;
