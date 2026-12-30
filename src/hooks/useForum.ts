"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiRequest, apiUploadEncryptedBlob } from "@/lib/api-client";
import {
  encryptFileForUpload,
  encryptText,
  resolveChannelKeyInfo,
} from "@/lib/e2ee";
import { useAuthContext } from "@/config/AuthContext";
import { queryKeys } from "@/lib/query-keys";
import { useAppDispatch } from "@/redux/hooks";
import { setActiveChannel } from "@/redux/chatSlice";
import type {
  ChatMessage,
  ForumChannel,
  MessageReplyPreview,
} from "@/types";

interface ChannelsResponse {
  channels: ForumChannel[];
  onlineCount: number;
}

export const useChannelsQuery = () => {
  const { user } = useAuthContext();

  return useQuery<ForumChannel[]>({
    queryKey: queryKeys.channels,
    enabled: Boolean(user?.uid),
    staleTime: 30 * 1000,
    refetchInterval: 4000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const data = await apiRequest<ChannelsResponse>("/api/channels");
      return data.channels;
    },
  });
};

export const useChannelMessages = (channelId?: string | null) => {
  const { user } = useAuthContext();

  return useQuery<ChatMessage[]>({
    queryKey: queryKeys.channelMessages(channelId),
    enabled: Boolean(user?.uid && channelId),
    staleTime: 30 * 1000,
    refetchInterval: 4000,
    refetchIntervalInBackground: false,
    gcTime: 10 * 60 * 1000,
    queryFn: async () => {
      if (!channelId) return [];
      const data = await apiRequest<{ messages: ChatMessage[] }>(
        `/api/channels/${channelId}/messages`
      );
      return data.messages;
    },
  });
};

interface CreateChannelVars {
  name: string;
  description?: string;
}

export const useCreateChannelMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (vars: CreateChannelVars) => {
      const data = await apiRequest<{ channel: ForumChannel }>("/api/channels", {
        method: "POST",
        body: JSON.stringify(vars),
      });
      return data.channel;
    },
    onSuccess: (channel) => {
      queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) => {
        if (!old) return [channel];
        if (old.some((c) => c.id === channel.id)) return old;
        return [...old, channel];
      });
      dispatch(setActiveChannel({ channelId: channel.id, openMobile: true }));
      toast.success(`Created #${channel.name}`);
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to create channel"
      );
    },
  });
};

interface SendMessageVars {
  channelId: string;
  senderId: string;
  senderName: string;
  userImg: string;
  text: string;
  time: string;
  keyB64: string;
  keyFingerprint: string;
  replyTo?: MessageReplyPreview | null;
  forwarded?: boolean;
  image?: File | null;
}

export const useSendMessageMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      senderId,
      senderName,
      userImg,
      text,
      time,
      keyB64,
      replyTo,
      forwarded,
      image,
    }: SendMessageVars) => {
      let imgUrl = "";
      let imgIv = "";
      let imgMime = "";

      if (image) {
        const encryptedFile = await encryptFileForUpload(image, keyB64);
        imgUrl = await apiUploadEncryptedBlob(encryptedFile.blob);
        imgIv = encryptedFile.iv;
        imgMime = encryptedFile.mimeType;
      }

      const encryptedPayload = text
        ? await encryptText(text, keyB64)
        : {
            ciphertext: "",
            iv: "",
            alg: "AES-256-GCM" as const,
            keyFingerprint: "",
          };

      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/channels/${channelId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            senderId,
            senderName,
            userImg,
            text: "",
            img: imgUrl,
            imgIv,
            imgMime,
            encrypted: true,
            alg: encryptedPayload.alg,
            iv: encryptedPayload.iv,
            ciphertext: encryptedPayload.ciphertext,
            keyFingerprint: encryptedPayload.keyFingerprint,
            replyTo: replyTo ?? null,
            forwarded: Boolean(forwarded),
            time,
          }),
        }
      );

      return data.message;
    },
    onMutate: async (vars) => {
      const messagesKey = queryKeys.channelMessages(vars.channelId);
      await queryClient.cancelQueries({ queryKey: messagesKey });

      const previousMessages =
        queryClient.getQueryData<ChatMessage[]>(messagesKey);
      const previousChannels = queryClient.getQueryData<ForumChannel[]>(
        queryKeys.channels
      );

      const tempId = `temp-${Date.now()}`;
      const optimisticMessage: ChatMessage = {
        id: tempId,
        channelId: vars.channelId,
        senderId: vars.senderId,
        senderName: vars.senderName,
        userImg: vars.userImg,
        text: vars.text,
        img: "",
        encrypted: true,
        alg: "AES-256-GCM",
        keyFingerprint: vars.keyFingerprint,
        replyTo: vars.replyTo ?? null,
        forwarded: Boolean(vars.forwarded),
        time: vars.time,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData<ChatMessage[]>(messagesKey, (old = []) => [
        ...old,
        optimisticMessage,
      ]);

      const preview = vars.image
        ? vars.image.type.startsWith("video/")
          ? "Encrypted video"
          : "Encrypted photo"
        : "Encrypted message";
      const nowIso = new Date().toISOString();
      queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
        old?.map((c) =>
          c.id === vars.channelId
            ? {
                ...c,
                lastMessage: preview,
                lastSenderId: vars.senderId,
                lastSenderName: vars.senderName,
                lastMessageTime: vars.time,
                messageCount: c.messageCount + 1,
                updatedAt: nowIso,
              }
            : c
        )
      );

      return { previousMessages, previousChannels, messagesKey, tempId };
    },
    onSuccess: (serverMessage, _vars, context) => {
      if (!context) return;

      queryClient.setQueryData<ChatMessage[]>(
        context.messagesKey,
        (old = []) => {
          const alreadyHasServer = old.some((m) => m.id === serverMessage.id);
          if (alreadyHasServer) {
            return old.filter((m) => m.id !== context.tempId);
          }
          return old.map((m) =>
            m.id === context.tempId ? serverMessage : m
          );
        }
      );
    },
    onError: (error, _vars, context) => {
      if (context?.previousMessages) {
        queryClient.setQueryData(context.messagesKey, context.previousMessages);
      }
      if (context?.previousChannels) {
        queryClient.setQueryData(queryKeys.channels, context.previousChannels);
      }
      toast.error(
        error instanceof Error ? error.message : "Failed to send message"
      );
    },
  });
};

export const useEditMessageMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      messageId,
      text,
      keyB64,
    }: {
      channelId: string;
      messageId: string;
      text: string;
      keyB64: string;
    }) => {
      const encryptedPayload = await encryptText(text, keyB64);
      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/channels/${channelId}/messages/${messageId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "edit",
            encrypted: true,
            alg: encryptedPayload.alg,
            iv: encryptedPayload.iv,
            ciphertext: encryptedPayload.ciphertext,
            keyFingerprint: encryptedPayload.keyFingerprint,
          }),
        }
      );
      return data.message;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ChatMessage[]>(
        queryKeys.channelMessages(updated.channelId),
        (old = []) => old.map((m) => (m.id === updated.id ? updated : m))
      );
      toast.success("Message edited");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to edit message"
      );
    },
  });
};

export const useReactMessageMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      messageId,
      emoji,
    }: {
      channelId: string;
      messageId: string;
      emoji: string;
    }) => {
      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/channels/${channelId}/messages/${messageId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ action: "react", emoji }),
        }
      );
      return data.message;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ChatMessage[]>(
        queryKeys.channelMessages(updated.channelId),
        (old = []) => old.map((m) => (m.id === updated.id ? updated : m))
      );
    },
  });
};

export const useDeleteMessageMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      messageId,
    }: {
      channelId: string;
      messageId: string;
    }) => {
      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/channels/${channelId}/messages/${messageId}`,
        { method: "DELETE" }
      );
      return data.message;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ChatMessage[]>(
        queryKeys.channelMessages(updated.channelId),
        (old = []) => old.map((m) => (m.id === updated.id ? updated : m))
      );
      toast.success("Message deleted");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete message"
      );
    },
  });
};

export const useForwardMessageMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      targetChannelId,
      text,
      time,
    }: {
      targetChannelId: string;
      text: string;
      time: string;
    }) => {
      const keyInfo = await resolveChannelKeyInfo(targetChannelId);
      const encryptedPayload = await encryptText(text, keyInfo.keyB64);

      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/channels/${targetChannelId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            text: "",
            encrypted: true,
            alg: encryptedPayload.alg,
            iv: encryptedPayload.iv,
            ciphertext: encryptedPayload.ciphertext,
            keyFingerprint: encryptedPayload.keyFingerprint,
            forwarded: true,
            time,
          }),
        }
      );
      return data.message;
    },
    onSuccess: (msg) => {
      queryClient.setQueryData<ChatMessage[]>(
        queryKeys.channelMessages(msg.channelId),
        (old) => {
          if (!old) return [msg];
          if (old.some((m) => m.id === msg.id)) return old;
          return [...old, msg];
        }
      );
      toast.success("Message forwarded");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to forward message"
      );
    },
  });
};

export const useClearChatMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (channelId: string) => {
      await apiRequest(`/api/channels/${channelId}/messages`, {
        method: "DELETE",
      });
      return channelId;
    },
    onSuccess: (channelId) => {
      queryClient.setQueryData<ChatMessage[]>(
        queryKeys.channelMessages(channelId),
        []
      );
      queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
        old?.map((c) =>
          c.id === channelId
            ? {
                ...c,
                lastMessage: "",
                lastMessageEncrypted: false,
                lastMessageCiphertext: "",
                lastMessageIv: "",
                lastMessageHasImage: false,
                lastSenderId: "",
                lastSenderName: "",
                lastMessageTime: "",
                messageCount: 0,
              }
            : c
        )
      );
      toast.success("Chat cleared");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to clear chat"
      );
    },
  });
};

export const useSetDisappearingMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      disappearingSeconds,
    }: {
      channelId: string;
      disappearingSeconds: number;
    }) => {
      const data = await apiRequest<{ channel: ForumChannel }>(
        `/api/channels/${channelId}/settings`,
        {
          method: "PATCH",
          body: JSON.stringify({ disappearingSeconds }),
        }
      );
      return data.channel;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ForumChannel[]>(queryKeys.channels, (old) =>
        old?.map((c) => (c.id === updated.id ? updated : c))
      );
      toast.success(
        updated.disappearingSeconds
          ? "Disappearing messages turned on"
          : "Disappearing messages turned off"
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to update setting"
      );
    },
  });
};

export const useToggleBlockMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const data = await apiRequest<{
        blocked: boolean;
        blockedUserIds: string[];
      }>(`/api/people/${userId}/block`, { method: "POST" });
      return data;
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success(res.blocked ? "User blocked" : "User unblocked");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to update block status"
      );
    },
  });
};

export const useReportMutation = () => {
  return useMutation({
    mutationFn: async (payload: {
      targetType: "user" | "channel";
      targetId: string;
      targetName: string;
      reason: string;
      details?: string;
    }) => {
      return apiRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast.success("Report submitted. Thank you for keeping Convo safe.");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to submit report"
      );
    },
  });
};
