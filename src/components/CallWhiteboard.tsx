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

export interface RemoteWhiteboardCursor {
  userId: string;
  username: string;
  avatarUrl?: string;
  x: number;
  y: number;
  updatedAt: number;
}

const CURSOR_COLORS = [
  "#00a884",
  "#38bdf8",
  "#fbbf24",
  "#fb7185",
  "#a78bfa",
  "#34d399",
];

function getCollaboratorColor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const stroke = CURSOR_COLORS[hash % CURSOR_COLORS.length] ?? "#00a884";
  return { background: `${stroke}33`, stroke };
}

interface ExcalidrawApiLike {
  updateScene: (scene: {
    elements?: readonly unknown[];
    collaborators?: Map<string, unknown>;
  }) => void;
  resetScene: () => void;
}

interface CallWhiteboardProps {
  remoteScene: string | null;
  remoteClearTick: number;
  remoteCursors: Record<string, RemoteWhiteboardCursor>;
  onSceneChange: (serializedElements: string) => void;
  onCursorMove: (point: { x: number; y: number }) => void;
  onClear: () => void;
  onClose: () => void;
}

const CallWhiteboard = ({
  remoteScene,
  remoteClearTick,
  remoteCursors,
  onSceneChange,
  onCursorMove,
  onClear,
  onClose,
}: CallWhiteboardProps) => {
  const [api, setApi] = useState<ExcalidrawApiLike | null>(null);
  const lastSerializedRef = useRef<string>("");
  const applyingRemoteRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCursorSentRef = useRef(0);

  // Apply remote Excalidraw scene updates (including any drawn before we opened the board).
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

  // Render live collaborator cursors with names & avatar colors via Excalidraw's native API.
  useEffect(() => {
    if (!api) return;
    const now = Date.now();
    const collaborators = new Map<string, unknown>();
    for (const c of Object.values(remoteCursors)) {
      if (now - c.updatedAt > 6000) continue;
      collaborators.set(c.userId, {
        id: c.userId,
        username: c.username,
        avatarUrl: c.avatarUrl,
        color: getCollaboratorColor(c.userId),
        pointer: {
          x: c.x,
          y: c.y,
          tool: "pointer",
        },
      });
    }
    api.updateScene({ collaborators });
  }, [api, remoteCursors]);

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

  const handlePointerUpdate = (payload: {
    pointer?: { x: number; y: number };
  }) => {
    if (!payload.pointer) return;
    const now = Date.now();
    if (now - lastCursorSentRef.current < 140) return;
    lastCursorSentRef.current = now;
    onCursorMove({
      x: Math.round(payload.pointer.x),
      y: Math.round(payload.pointer.y),
    });
  };

  const activeCollaboratorCount = Object.keys(remoteCursors).length;

  return (
    <div className="hidden min-h-0 flex-1 flex-col bg-[#121212] sm:flex">
      {/* Compact Convo header bar above Excalidraw */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/10 bg-[#111b21] px-3 text-white">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
            <PenTool className="h-3 w-3 text-wa-green" />
            Whiteboard
          </span>
          {activeCollaboratorCount > 0 && (
            <span className="rounded-full bg-wa-green/20 px-2 py-0.5 text-[10px] font-medium text-wa-green">
              {activeCollaboratorCount + 1} live
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              lastSerializedRef.current = "[]";
              api?.resetScene();
              onClear();
            }}
            className="flex h-6 items-center gap-1 rounded bg-rose-600/20 px-2 text-[11px] text-rose-300 transition hover:bg-rose-600/35"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close whiteboard"
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Real Excalidraw Canvas */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Excalidraw
          theme="dark"
          UIOptions={{
            canvasActions: {
              loadScene: false,
              export: { saveFileToDisk: true },
            },
          }}
          excalidrawAPI={(instance) =>
            setApi(instance as unknown as ExcalidrawApiLike)
          }
          onChange={(elements) => handleChange(elements)}
          onPointerUpdate={(payload) => handlePointerUpdate(payload)}
        />
      </div>
    </div>
  );
};

export default CallWhiteboard;
