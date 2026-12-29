"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { apiRequest, apiUploadMedia } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { useAppDispatch } from "@/redux/hooks";
import { setActiveChannel } from "@/redux/chatSlice";
import type {
  BroadcastChannelItem,
  CallLogItem,
  ForumChannel,
  ReelItem,
  StatusItem,
  UserProfile,
} from "@/types";

export const usePeopleQuery = () => {
  const { user } = useAuthContext();

  return useQuery<UserProfile[]>({
    queryKey: queryKeys.people,
    enabled: Boolean(user?.uid),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const data = await apiRequest<{ people: UserProfile[] }>("/api/people");
      return data.people;
    },
  });
};

export const useStartDirectChatMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (userId: string) => {
      const data = await apiRequest<{ channel: ForumChannel }>(
        `/api/people/${userId}/chat`,
        { method: "POST" }
      );
      return data.channel;
    },
    onSuccess: (channel) => {
      queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) => {
        if (!old) return [channel];
        if (old.some((c) => c.id === channel.id)) return old;
        return [...old, channel];
      });
      dispatch(setActiveChannel({ channelId: channel.id, openMobile: true }));
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to start chat"
      );
    },
  });
};

export const useStatusesQuery = () => {
  const { user } = useAuthContext();

  return useQuery<StatusItem[]>({
    queryKey: queryKeys.statuses,
    enabled: Boolean(user?.uid),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const data = await apiRequest<{ statuses: StatusItem[] }>("/api/status");
      return data.statuses;
    },
  });
};

export const useCreateStatusMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      kind: "text" | "image";
      text: string;
      bgColor: string;
      file?: File | null;
    }) => {
      let mediaUrl = "";
      if (input.kind === "image" && input.file) {
        const uploaded = await apiUploadMedia(input.file);
        mediaUrl = uploaded.url;
      }

      const data = await apiRequest<{ status: StatusItem }>("/api/status", {
        method: "POST",
        body: JSON.stringify({
          kind: input.kind,
          text: input.text,
          bgColor: input.bgColor,
          mediaUrl,
        }),
      });
      return data.status;
    },
    onSuccess: (status) => {
      queryClient.setQueryData<StatusItem[]>(queryKeys.statuses, (old) => {
        if (!old) return [status];
        if (old.some((s) => s.id === status.id)) return old;
        return [status, ...old];
      });
      toast.success("Status posted for 24 hours!");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to post status"
      );
    },
  });
};

export const useMarkStatusViewedMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (statusId: string) => {
      const data = await apiRequest<{ status: StatusItem }>(
        `/api/status/${statusId}`,
        { method: "POST" }
      );
      return data.status;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<StatusItem[]>(queryKeys.statuses, (old) =>
        old?.map((s) => (s.id === updated.id ? updated : s))
      );
    },
  });
};

export const useDeleteStatusMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (statusId: string) => {
      await apiRequest(`/api/status/${statusId}`, { method: "DELETE" });
      return statusId;
    },
    onSuccess: (statusId) => {
      queryClient.setQueryData<StatusItem[]>(queryKeys.statuses, (old) =>
        old?.filter((s) => s.id !== statusId)
      );
      toast.success("Status deleted");
    },
  });
};

export const useReelsQuery = () => {
  const { user } = useAuthContext();

  return useQuery<ReelItem[]>({
    queryKey: queryKeys.reels,
    enabled: Boolean(user?.uid),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const data = await apiRequest<{ reels: ReelItem[] }>("/api/reels");
      return data.reels;
    },
  });
};

export const useCreateReelMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { file: File; caption: string }) => {
      const uploaded = await apiUploadMedia(input.file);
      const data = await apiRequest<{ reel: ReelItem }>("/api/reels", {
        method: "POST",
        body: JSON.stringify({
          mediaType: uploaded.mediaType,
          mediaUrl: uploaded.url,
          caption: input.caption,
        }),
      });
      return data.reel;
    },
    onSuccess: (reel) => {
      queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) => {
        if (!old) return [reel];
        if (old.some((r) => r.id === reel.id)) return old;
        return [reel, ...old];
      });
      toast.success("Reel published!");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to publish reel"
      );
    },
  });
};

export const useToggleReelLikeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reelId: string) => {
      const data = await apiRequest<{ reel: ReelItem }>(
        `/api/reels/${reelId}/like`,
        { method: "POST" }
      );
      return data.reel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) =>
        old?.map((r) => (r.id === updated.id ? updated : r))
      );
    },
  });
};

export const useAddReelCommentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ reelId, text }: { reelId: string; text: string }) => {
      const data = await apiRequest<{ reel: ReelItem }>(
        `/api/reels/${reelId}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ text }),
        }
      );
      return data.reel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) =>
        old?.map((r) => (r.id === updated.id ? updated : r))
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to post comment"
      );
    },
  });
};

export const useDeleteReelMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reelId: string) => {
      await apiRequest(`/api/reels/${reelId}`, { method: "DELETE" });
      return reelId;
    },
    onSuccess: (reelId) => {
      queryClient.setQueryData<ReelItem[]>(queryKeys.reels, (old) =>
        old?.filter((r) => r.id !== reelId)
      );
      toast.success("Reel deleted");
    },
  });
};

// --- Call History ---
export const useCallHistoryQuery = () => {
  const { user } = useAuthContext();

  return useQuery<CallLogItem[]>({
    queryKey: queryKeys.callHistory,
    enabled: Boolean(user?.uid),
    staleTime: 15 * 1000,
    queryFn: async () => {
      const data = await apiRequest<{ callLogs: CallLogItem[] }>(
        "/api/calls/history"
      );
      return data.callLogs;
    },
  });
};

export const useClearCallHistoryMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await apiRequest("/api/calls/history", { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.setQueryData<CallLogItem[]>(queryKeys.callHistory, []);
      toast.success("Call history cleared");
    },
  });
};

// --- Broadcast Channels ---
export const useBroadcastChannelsQuery = () => {
  const { user } = useAuthContext();

  return useQuery<BroadcastChannelItem[]>({
    queryKey: queryKeys.broadcastChannels,
    enabled: Boolean(user?.uid),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const data = await apiRequest<{ channels: BroadcastChannelItem[] }>(
        "/api/broadcast-channels"
      );
      return data.channels;
    },
  });
};

export const useCreateBroadcastChannelMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      description?: string;
      color?: string;
    }) => {
      const data = await apiRequest<{ channel: BroadcastChannelItem }>(
        "/api/broadcast-channels",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.channel;
    },
    onSuccess: (channel) => {
      queryClient.setQueryData<BroadcastChannelItem[]>(
        queryKeys.broadcastChannels,
        (old) => {
          if (!old) return [channel];
          if (old.some((c) => c.id === channel.id)) return old;
          return [channel, ...old];
        }
      );
      toast.success(`Channel "${channel.name}" created`);
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to create channel"
      );
    },
  });
};

export const useToggleBroadcastFollowMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (channelId: string) => {
      const data = await apiRequest<{ channel: BroadcastChannelItem }>(
        `/api/broadcast-channels/${channelId}/follow`,
        { method: "POST" }
      );
      return data.channel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<BroadcastChannelItem[]>(
        queryKeys.broadcastChannels,
        (old) => old?.map((c) => (c.id === updated.id ? updated : c))
      );
    },
  });
};

export const useCreateBroadcastPostMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      channelId: string;
      text: string;
      file?: File | null;
    }) => {
      let mediaUrl = "";
      if (input.file) {
        const uploaded = await apiUploadMedia(input.file);
        mediaUrl = uploaded.url;
      }

      const data = await apiRequest<{ channel: BroadcastChannelItem }>(
        `/api/broadcast-channels/${input.channelId}/posts`,
        {
          method: "POST",
          body: JSON.stringify({
            text: input.text,
            mediaUrl,
          }),
        }
      );
      return data.channel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<BroadcastChannelItem[]>(
        queryKeys.broadcastChannels,
        (old) => old?.map((c) => (c.id === updated.id ? updated : c))
      );
      toast.success("Update posted");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to post update"
      );
    },
  });
};

export const useReactBroadcastPostMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      channelId: string;
      postId: string;
      emoji: string;
    }) => {
      const data = await apiRequest<{ channel: BroadcastChannelItem }>(
        `/api/broadcast-channels/${input.channelId}/posts/${input.postId}/react`,
        {
          method: "PATCH",
          body: JSON.stringify({ emoji: input.emoji }),
        }
      );
      return data.channel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<BroadcastChannelItem[]>(
        queryKeys.broadcastChannels,
        (old) => old?.map((c) => (c.id === updated.id ? updated : c))
      );
    },
  });
};

export const useDeleteBroadcastChannelMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (channelId: string) => {
      await apiRequest(`/api/broadcast-channels/${channelId}`, {
        method: "DELETE",
      });
      return channelId;
    },
    onSuccess: (channelId) => {
      queryClient.setQueryData<BroadcastChannelItem[]>(
        queryKeys.broadcastChannels,
        (old) => old?.filter((c) => c.id !== channelId)
      );
      toast.success("Channel deleted");
    },
  });
};
