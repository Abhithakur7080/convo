"use client";

import { useEffect } from "react";
import toast from "react-hot-toast";
import { isValidKeyBase64, storeChannelKey } from "@/lib/e2ee";
import { notifyChannelKeyChanged } from "@/hooks/useChannelKey";
import { useAppDispatch } from "@/redux/hooks";
import { setActiveChannel } from "@/redux/chatSlice";

const InviteKeyImporter = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    const channelParam = url.searchParams.get("channel")?.trim() || "general";
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const rawKey = hashParams.get("key")?.trim() ?? "";

    if (!rawKey) return;

    if (!isValidKeyBase64(rawKey)) {
      toast.error("Invalid encryption key in invite link.");
      return;
    }

    storeChannelKey(channelParam, rawKey);
    notifyChannelKeyChanged(channelParam);
    dispatch(setActiveChannel({ channelId: channelParam, openMobile: true }));

    // Remove the secret fragment from the address bar immediately.
    url.hash = "";
    url.searchParams.delete("channel");
    window.history.replaceState(null, "", url.pathname + url.search);

    toast.success(`Imported E2EE key for #${channelParam}`);
  }, [dispatch]);

  return null;
};

export default InviteKeyImporter;
