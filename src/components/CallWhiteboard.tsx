"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Loader2, PenTool, Trash2, X } from "lucide-react";
import "@excalidraw/excalidraw/index.css";

// Lazy-load Excalidraw client-side only so SSR and mobile initial loads stay fast.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((mod) => mod.Excalidraw),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center bg-[#121212] text-white/70">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-wa-green" />
        <span className="text-sm">Loading Excalidraw whiteboard...</span>
      </div>
    ),
  }
);

interface ExcalidrawApiLike {
  updateScene: (scene: { elements: readonly unknown[] }) => void;
  resetScene: () => void;
}

interface CallWhiteboardProps {
  remoteScene: string | null;
  remoteClearTick: number;
  onSceneChange: (serializedElements: string) => void;
  onClear: () => void;
  onClose: () => void;
}

const CallWhiteboard = ({
  remoteScene,
  remoteClearTick,
  onSceneChange,
  onClear,
  onClose,
}: CallWhiteboardProps) => {
  const [api, setApi] = useState<ExcalidrawApiLike | null>(null);
  const lastSerializedRef = useRef<string>("");
  const applyingRemoteRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Apply remote Excalidraw scene updates without echoing them back.
  useEffect(() => {
    if (!api || !remoteScene) return;
    if (remoteScene === lastSerializedRef.current) return;
    try {
      const elements = JSON.parse(remoteScene) as readonly unknown[];
      if (!Array.isArray(elements)) return;
      applyingRemoteRef.current = true;
      lastSerializedRef.current = remoteScene;
      api.updateScene({ elements });
      setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 60);
    } catch {
      applyingRemoteRef.current = false;
    }
  }, [api, remoteScene]);

  // Handle remote clear signal.
  useEffect(() => {
    if (!api || remoteClearTick === 0) return;
    applyingRemoteRef.current = true;
    lastSerializedRef.current = "[]";
    api.resetScene();
    setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 60);
  }, [api, remoteClearTick]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const handleChange = (elements: readonly unknown[]) => {
    if (applyingRemoteRef.current) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      try {
        const serialized = JSON.stringify(elements);
        if (serialized === lastSerializedRef.current) return;
        lastSerializedRef.current = serialized;
        onSceneChange(serialized);
      } catch {
        // Ignore non-serializable transient state.
      }
    }, 350);
  };

  return (
    <div className="hidden min-h-0 flex-1 flex-col bg-[#121212] sm:flex">
      {/* Compact Convo header bar above Excalidraw */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#111b21] px-4 py-1.5 text-white">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <PenTool className="h-3.5 w-3.5 text-wa-green" />
          Whiteboard
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/65">
            Excalidraw
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              lastSerializedRef.current = "[]";
              api?.resetScene();
              onClear();
            }}
            className="flex h-7 items-center gap-1 rounded-lg bg-rose-600/20 px-2 text-xs text-rose-300 transition hover:bg-rose-600/35"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close whiteboard"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Real Excalidraw Canvas */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Excalidraw
          theme="dark"
          excalidrawAPI={(instance) =>
            setApi(instance as unknown as ExcalidrawApiLike)
          }
          onChange={(elements) => handleChange(elements)}
        />
      </div>
    </div>
  );
};

export default CallWhiteboard;
