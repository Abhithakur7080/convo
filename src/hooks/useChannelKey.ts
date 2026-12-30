"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearStoredChannelKey,
  deriveKeyBase64FromPassphrase,
  generateRandomKeyBase64,
  resolveChannelKeyInfo,
  storeChannelKey,
  type ChannelKeyInfo,
} from "@/lib/e2ee";

const keyChangeListeners = new Set<(channelId: string) => void>();

export function notifyChannelKeyChanged(channelId: string) {
  for (const listener of keyChangeListeners) {
    listener(channelId);
  }
}

export function subscribeChannelKeyChanges(
  listener: (channelId: string) => void
) {
  keyChangeListeners.add(listener);
  return () => {
    keyChangeListeners.delete(listener);
  };
}

export const useChannelKey = (channelId: string) => {
  const [keyInfo, setKeyInfo] = useState<ChannelKeyInfo | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChange = (changedId: string) => {
      if (changedId === channelId) {
        setVersion((v) => v + 1);
      }
    };
    keyChangeListeners.add(onChange);
    return () => {
      keyChangeListeners.delete(onChange);
    };
  }, [channelId]);

  useEffect(() => {
    let active = true;
    void resolveChannelKeyInfo(channelId).then((info) => {
      if (active) {
        setKeyInfo(info);
      }
    });
    return () => {
      active = false;
    };
  }, [channelId, version]);

  const setPassphrase = useCallback(
    async (passphrase: string) => {
      const derived = await deriveKeyBase64FromPassphrase(
        passphrase,
        channelId
      );
      storeChannelKey(channelId, derived);
      notifyChannelKeyChanged(channelId);
      return derived;
    },
    [channelId]
  );

  const rotateRandomKey = useCallback(() => {
    const randomKey = generateRandomKeyBase64();
    storeChannelKey(channelId, randomKey);
    notifyChannelKeyChanged(channelId);
    return randomKey;
  }, [channelId]);

  const resetToDefaultKey = useCallback(() => {
    clearStoredChannelKey(channelId);
    notifyChannelKeyChanged(channelId);
  }, [channelId]);

  return {
    keyInfo,
    setPassphrase,
    rotateRandomKey,
    resetToDefaultKey,
  };
};
