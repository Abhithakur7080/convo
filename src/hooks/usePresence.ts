"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthContext } from "@/config/AuthContext";
import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type { PresenceState, TypingStateMap } from "@/lib/presence-utils";

const EMPTY_PRESENCE: PresenceState = {
  onlineCount: 0,
  onlineUserIds: [],
  lastSeenMap: {},
};

const EMPTY_TYPING_MAP: TypingStateMap = {};

export const usePresenceQuery = () => {
  const { user } = useAuthContext();

  return useQuery<PresenceState>({
    queryKey: queryKeys.presence,
    enabled: Boolean(user?.uid),
    staleTime: Infinity,
    initialData: EMPTY_PRESENCE,
    queryFn: () => apiRequest<PresenceState>("/api/presence"),
  });
};

export const useTypingMapQuery = () => {
  return useQuery<TypingStateMap>({
    queryKey: queryKeys.typing,
    staleTime: Infinity,
    initialData: EMPTY_TYPING_MAP,
    queryFn: () => EMPTY_TYPING_MAP,
  });
};

export const useTypingEmitter = (channelId: string) => {
  const { user } = useAuthContext();
  const lastSentRef = useRef<number>(0);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const sendTyping = useCallback(
    (isTyping: boolean) => {
      if (!user?.uid || !channelId) return;
      void fetch(`/api/channels/${channelId}/typing`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTyping }),
      }).catch(() => {
        // Ignore transient network errors for ephemeral typing signal.
      });
    },
    [channelId, user?.uid]
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (!isTypingRef.current || now - lastSentRef.current > 2000) {
      isTypingRef.current = true;
      lastSentRef.current = now;
      sendTyping(true);
    }

    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        sendTyping(false);
      }
    }, 2500);
  }, [sendTyping]);

  const stopTyping = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      sendTyping(false);
    }
  }, [sendTyping]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (isTypingRef.current) {
        isTypingRef.current = false;
        sendTyping(false);
      }
    };
  }, [channelId, sendTyping]);

  return { notifyTyping, stopTyping };
};
