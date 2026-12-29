"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  ImagePlus,
  Loader2,
  Megaphone,
  Plus,
  Search,
  SendHorizontal,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import {
  useBroadcastChannelsQuery,
  useCreateBroadcastChannelMutation,
  useCreateBroadcastPostMutation,
  useDeleteBroadcastChannelMutation,
  useReactBroadcastPostMutation,
  useToggleBroadcastFollowMutation,
} from "@/hooks/useSocial";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { BroadcastChannelItem } from "@/types";

const CHANNEL_COLORS = [
  "#00a884",
  "#0284c7",
  "#7c3aed",
  "#d97706",
  "#e11d48",
  "#0d9488",
];

const QUICK_REACTIONS = ["👍", "❤️", "🔥", "👏", "😂", "🙌"];

function formatPostTime(iso: string): string {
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

const ChannelsView = () => {
  const { user } = useAuthContext();
  const { data: channels = [], isLoading } = useBroadcastChannelsQuery();
  const createChannelMutation = useCreateBroadcastChannelMutation();
  const toggleFollowMutation = useToggleBroadcastFollowMutation();
  const createPostMutation = useCreateBroadcastPostMutation();
  const reactPostMutation = useReactBroadcastPostMutation();
  const deleteChannelMutation = useDeleteBroadcastChannelMutation();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(CHANNEL_COLORS[0]!);

  const [postText, setPostText] = useState("");
  const [postFile, setPostFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      channels.filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      ),
    [channels, q]
  );

  const currentUserId = user?.uid ?? "";

  const following = useMemo(
    () => filtered.filter((c) => currentUserId && c.followerIds.includes(currentUserId)),
    [filtered, currentUserId]
  );
  const discover = useMemo(
    () =>
      filtered.filter((c) => !currentUserId || !c.followerIds.includes(currentUserId)),
    [filtered, currentUserId]
  );

  const activeChannel: BroadcastChannelItem | null =
    channels.find((c) => c.id === selectedId) ?? channels[0] ?? null;

  const isFollowing = Boolean(
    activeChannel && user?.uid && activeChannel.followerIds.includes(user.uid)
  );
  const isOwner = Boolean(activeChannel && user?.uid === activeChannel.ownerId);

  const handleCreateChannel = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Channel name must be at least 2 characters");
      return;
    }
    try {
      const created = await createChannelMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        color,
      });
      setSelectedId(created.id);
      setMobileOpen(true);
      setName("");
      setDescription("");
      setCreateOpen(false);
    } catch {
      // Handled by mutation onError toast.
    }
  };

  const handlePublishPost = async () => {
    if (!activeChannel || (!postText.trim() && !postFile)) return;
    const text = postText.trim();
    const file = postFile;
    setPostText("");
    setPostFile(null);
    if (fileRef.current) fileRef.current.value = "";
    try {
      await createPostMutation.mutateAsync({
        channelId: activeChannel.id,
        text,
        file,
      });
    } catch {
      setPostText(text);
      // Handled by mutation onError toast.
    }
  };

  const renderRow = (channel: BroadcastChannelItem, showFollowBtn = false) => {
    const selected = activeChannel?.id === channel.id;
    const latestPost = channel.posts[channel.posts.length - 1];
    return (
      <div
        key={channel.id}
        onClick={() => {
          setSelectedId(channel.id);
          setMobileOpen(true);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            setSelectedId(channel.id);
            setMobileOpen(true);
          }
        }}
        className={cn(
          "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-wa-hover",
          selected && "bg-wa-active hover:bg-wa-active"
        )}
      >
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs"
          style={{ backgroundColor: channel.color }}
        >
          {channel.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1 truncate text-sm font-semibold text-foreground">
              <span className="truncate">{channel.name}</span>
              {channel.verified && (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-wa-green" />
              )}
            </p>
            {latestPost && !showFollowBtn && (
              <span className="shrink-0 text-[10.5px] text-wa-bubble-meta">
                {formatPostTime(latestPost.createdAt)}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {showFollowBtn
              ? `${channel.followerIds.length} follower${
                  channel.followerIds.length === 1 ? "" : "s"
                }`
              : latestPost?.text || channel.description}
          </p>
        </div>
        {showFollowBtn && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFollowMutation.mutate(channel.id);
            }}
            className="shrink-0 rounded-full bg-wa-green/12 px-3 py-1 text-xs font-semibold text-wa-teal transition hover:bg-wa-green hover:text-white dark:text-[#d9fdd3]"
          >
            Follow
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="flex h-full w-full overflow-hidden bg-wa-sidebar">
        {/* Left Channels List */}
        <aside
          className={cn(
            "h-full w-full shrink-0 flex-col border-r border-wa-divider bg-wa-sidebar sm:flex sm:w-[340px] lg:w-[380px]",
            mobileOpen ? "hidden" : "flex"
          )}
        >
          <div className="flex h-[60px] shrink-0 items-center justify-between px-4">
            <h1 className="text-[21px] font-bold tracking-tight text-foreground">
              Channels
            </h1>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              title="Create channel"
              aria-label="Create channel"
              className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-wa-divider px-3 pb-3">
            <div className="flex items-center rounded-lg bg-wa-panel px-3 py-1.5">
              <Search className="mr-2.5 h-4 w-4 shrink-0 text-wa-icon" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search channels"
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
          </div>

          <div className="thin-scrollbar flex-1 overflow-y-auto py-2">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <span className="loader" />
              </div>
            ) : (
              <>
                {following.length > 0 && (
                  <div className="px-3 pb-3">
                    <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Following ({following.length})
                    </p>
                    <div className="space-y-0.5">
                      {following.map((c) => renderRow(c, false))}
                    </div>
                  </div>
                )}

                {discover.length > 0 && (
                  <div className="px-3 pb-3">
                    <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Find channels ({discover.length})
                    </p>
                    <div className="space-y-0.5">
                      {discover.map((c) => renderRow(c, true))}
                    </div>
                  </div>
                )}

                {following.length === 0 && discover.length === 0 && (
                  <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No matching channels found.
                  </p>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Right Channel Feed */}
        <section
          className={cn(
            "h-full min-w-0 flex-1 flex-col sm:flex",
            mobileOpen ? "flex w-full" : "hidden"
          )}
        >
          {activeChannel ? (
            <>
              <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-wa-divider bg-wa-panel px-4">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Back to channels"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active sm:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: activeChannel.color }}
                  >
                    {activeChannel.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-[15px] font-semibold text-foreground">
                      <span className="truncate">{activeChannel.name}</span>
                      {activeChannel.verified && (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-wa-green" />
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {activeChannel.followerIds.length} follower
                      {activeChannel.followerIds.length === 1 ? "" : "s"} &bull;{" "}
                      {activeChannel.posts.length} update
                      {activeChannel.posts.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollowMutation.mutate(activeChannel.id)}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-xs font-semibold transition",
                      isFollowing
                        ? "border border-wa-divider bg-wa-sidebar text-foreground hover:bg-wa-hover"
                        : "bg-wa-green text-white hover:bg-wa-teal"
                    )}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteChannelMutation.mutate(activeChannel.id);
                        setSelectedId(null);
                        setMobileOpen(false);
                      }}
                      title="Delete channel"
                      aria-label="Delete channel"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition hover:bg-destructive/15 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </header>

              <div className="wa-wallpaper thin-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-[8%] lg:px-[14%]">
                <div className="mx-auto max-w-md rounded-xl bg-white/95 px-4 py-2.5 text-center text-xs text-muted-foreground shadow-xs dark:bg-[#182229]">
                  <p className="font-medium text-foreground">
                    {activeChannel.description}
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    Updates are posted by {activeChannel.ownerName}.
                  </p>
                </div>

                {activeChannel.posts.length === 0 ? (
                  <div className="my-auto text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-card text-wa-icon shadow-xs">
                      <Megaphone className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      No updates yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isOwner
                        ? "Share your first update below."
                        : "Check back soon for new updates from this channel."}
                    </p>
                  </div>
                ) : (
                  activeChannel.posts.map((post) => (
                    <article
                      key={post.id}
                      className="mx-auto w-full max-w-xl animate-msg-in rounded-2xl bg-wa-bubble-in p-3.5 shadow-[0_1px_2px_rgba(11,20,26,0.12)]"
                    >
                      {post.mediaUrl && (
                        <img
                          src={post.mediaUrl}
                          alt="Channel update"
                          className="mb-2.5 max-h-80 w-full rounded-xl object-cover"
                        />
                      )}
                      {post.text && (
                        <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-foreground">
                          {post.text}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-wa-divider/60 pt-2">
                        <div className="flex flex-wrap items-center gap-1">
                          {QUICK_REACTIONS.map((emoji) => {
                            const users = post.reactions[emoji] ?? [];
                            const reacted = Boolean(
                              user?.uid && users.includes(user.uid)
                            );
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  reactPostMutation.mutate({
                                    channelId: activeChannel.id,
                                    postId: post.id,
                                    emoji,
                                  })
                                }
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition hover:scale-105",
                                  reacted
                                    ? "border-wa-green bg-wa-green/15 text-foreground"
                                    : users.length > 0
                                      ? "border-wa-divider bg-wa-panel text-foreground"
                                      : "border-transparent bg-transparent text-muted-foreground hover:bg-wa-panel"
                                )}
                              >
                                <span>{emoji}</span>
                                {users.length > 0 && (
                                  <span className="text-[11px] font-medium">
                                    {users.length}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-[11px] text-wa-bubble-meta">
                          {formatPostTime(post.createdAt)}
                        </span>
                      </div>
                    </article>
                  ))
                )}
              </div>

              {isOwner ? (
                <div className="shrink-0 border-t border-wa-divider bg-wa-panel px-4 py-2.5">
                  {postFile && (
                    <div className="mb-2 flex items-center justify-between rounded-lg bg-wa-sidebar px-3 py-1.5 text-xs">
                      <span className="truncate text-foreground">
                        {postFile.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPostFile(null);
                          if (fileRef.current) fileRef.current.value = "";
                        }}
                        className="text-wa-icon hover:text-destructive"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      id="channelPostImg"
                      onChange={(e) => setPostFile(e.target.files?.[0] ?? null)}
                    />
                    <label
                      htmlFor="channelPostImg"
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-wa-icon transition hover:bg-wa-active"
                    >
                      <ImagePlus className="h-5 w-5" />
                    </label>
                    <input
                      type="text"
                      value={postText}
                      onChange={(e) => setPostText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handlePublishPost();
                        }
                      }}
                      placeholder={`Post an update to ${activeChannel.name}...`}
                      className="h-10 min-w-0 flex-1 rounded-full bg-wa-sidebar px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                    <button
                      type="button"
                      disabled={
                        (!postText.trim() && !postFile) ||
                        createPostMutation.isPending
                      }
                      onClick={() => void handlePublishPost()}
                      aria-label="Publish update"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wa-green text-white transition hover:bg-wa-teal disabled:opacity-45"
                    >
                      {createPostMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <SendHorizontal className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="shrink-0 border-t border-wa-divider bg-wa-panel px-4 py-3 text-center text-xs text-muted-foreground">
                  Only channel admins can post updates here. React to updates
                  above.
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-wa-panel text-wa-icon">
                <Megaphone className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">
                Stay updated with Channels
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Discover channels to follow updates or create your own to share
                announcements with everyone.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Create Channel Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCreateOpen(false)}
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm animate-scale-up-center rounded-xl border border-wa-divider bg-card p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">
                Create a channel
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => void handleCreateChannel(e)}
              className="space-y-3"
            >
              <Input
                type="text"
                placeholder="Channel name"
                value={name}
                maxLength={50}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
              <Input
                type="text"
                placeholder="Describe your channel (optional)"
                value={description}
                maxLength={200}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="flex items-center gap-2 pt-1">
                {CHANNEL_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    aria-label={`Color ${swatch}`}
                    className={cn(
                      "h-7 w-7 rounded-full transition",
                      color === swatch &&
                        "ring-2 ring-foreground ring-offset-2 ring-offset-card"
                    )}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createChannelMutation.isPending}
                  className="bg-wa-green text-white hover:bg-wa-teal"
                >
                  {createChannelMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>Create channel</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default ChannelsView;
