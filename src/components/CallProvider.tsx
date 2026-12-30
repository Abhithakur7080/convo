"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Hand,
  LayoutGrid,
  Maximize,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  MoreVertical,
  PenTool,
  Phone,
  PhoneOff,
  Radio,
  RotateCcw,
  RotateCw,
  ScreenShare,
  ScreenShareOff,
  Send,
  Smile,
  Sparkles,
  UserPlus,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { usePeopleQuery } from "@/hooks/useSocial";
import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import CallWhiteboard, {
  type RemoteWhiteboardCursor,
} from "@/components/CallWhiteboard";
import { cn } from "@/lib/utils";
import type {
  ActiveCallRoom,
  CallMode,
  CallSignalPayload,
} from "@/types";

function buildRtcConfig(): RTCConfiguration {
  const raw = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { iceServers: parsed };
      }
    } catch {
      // Fallback to default STUN server below.
    }
  }
  return {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
    iceCandidatePoolSize: 4,
  };
}

const RTC_CONFIG: RTCConfiguration = buildRtcConfig();

const EMPTY_CALLS: ActiveCallRoom[] = [];

interface CurrentCallState {
  callId: string;
  channelId: string;
  roomName: string;
  mode: CallMode;
  role: "host" | "participant" | "viewer";
  isDm: boolean;
}

interface IncomingInvite {
  callId: string;
  channelId: string;
  roomName: string;
  mode: CallMode;
  isDm: boolean;
  fromUserId: string;
  fromUserName: string;
  fromUserPhoto: string;
}

const CALL_REACTION_EMOJIS = ["👍", "❤️", "😂", "👏", "🎉", "🔥"];

const VIDEO_FILTERS = [
  { id: "none", label: "None", css: "none" },
  { id: "warm", label: "Warm", css: "sepia(0.28) saturate(1.25) brightness(1.04)" },
  { id: "cool", label: "Cool", css: "hue-rotate(185deg) saturate(0.85) brightness(1.03)" },
  { id: "bw", label: "B&W", css: "grayscale(1) contrast(1.1)" },
  { id: "vivid", label: "Vivid", css: "saturate(1.45) contrast(1.08)" },
  { id: "soft", label: "Soft", css: "brightness(1.08) contrast(0.92) saturate(0.95)" },
] as const;

const CALL_BACKGROUNDS = [
  { id: "default", label: "Dark", className: "bg-[#202c33]" },
  { id: "emerald", label: "Emerald", className: "bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#022c22]" },
  { id: "ocean", label: "Ocean", className: "bg-gradient-to-br from-[#0c4a6e] via-[#155e75] to-[#082f49]" },
  { id: "sunset", label: "Sunset", className: "bg-gradient-to-br from-[#7c2d12] via-[#9a3412] to-[#4c0519]" },
  { id: "dusk", label: "Dusk", className: "bg-gradient-to-br from-[#312e81] via-[#4c1d95] to-[#1e1b4b]" },
  { id: "studio", label: "Studio", className: "bg-gradient-to-br from-[#27272a] via-[#18181b] to-[#09090b]" },
] as const;

type CallFilterId = (typeof VIDEO_FILTERS)[number]["id"];
type CallBackgroundId = (typeof CALL_BACKGROUNDS)[number]["id"];

interface CallChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  time: string;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  leftPct: number;
}

interface RemotePeerMedia {
  userId: string;
  userName: string;
  userPhoto: string;
  stream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  screenSharing: boolean;
  handRaised?: boolean;
}

interface CallContextValue {
  activeCalls: ActiveCallRoom[];
  currentCall: CurrentCallState | null;
  startCall: (opts: {
    channelId: string;
    roomName: string;
    mode: CallMode;
    isDm: boolean;
  }) => Promise<void>;
  joinCall: (room: ActiveCallRoom) => Promise<void>;
  leaveCall: () => void;
}

const CallContext = createContext<CallContextValue>({
  activeCalls: EMPTY_CALLS,
  currentCall: null,
  startCall: async () => {},
  joinCall: async () => {},
  leaveCall: () => {},
});

export const useCall = () => useContext(CallContext);

function sendSignal(payload: Omit<CallSignalPayload, "fromUserId" | "fromUserName" | "fromUserPhoto">) {
  return fetch("/api/calls/signal", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Ignore transient signaling failure.
  });
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const VideoTile = ({
  stream,
  name,
  photo,
  muted,
  cameraOff,
  screenSharing,
  handRaised = false,
  videoFilter = "none",
  bgClassName = "bg-[#202c33]",
  isSelf = false,
  isHost = false,
  compact = false,
  className,
  onClick,
}: {
  stream: MediaStream | null;
  name: string;
  photo: string;
  muted?: boolean;
  cameraOff?: boolean;
  screenSharing?: boolean;
  handRaised?: boolean;
  videoFilter?: string;
  bgClassName?: string;
  isSelf?: boolean;
  isHost?: boolean;
  compact?: boolean;
  className?: string;
  onClick?: () => void;
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasVideo =
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === "live")) &&
    !cameraOff;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
    } else {
      el.srcObject = null;
    }
  }, [stream, hasVideo]);

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") onClick();
            }
          : undefined
      }
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-white/10 shadow-lg",
        compact
          ? "rounded-2xl border-2 border-white/30 shadow-2xl"
          : "aspect-video max-h-[calc(100dvh-13rem)] w-full rounded-2xl",
        onClick && "cursor-pointer transition hover:brightness-110 active:scale-[0.99]",
        bgClassName,
        handRaised && "ring-2 ring-amber-400",
        className
      )}
    >
      {handRaised && (
        <div
          className={cn(
            "absolute z-10 inline-flex items-center gap-1 rounded-full bg-amber-400 font-bold text-black shadow-md",
            compact ? "right-1.5 top-1.5 px-1.5 py-0.5 text-[10px]" : "right-3 top-3 px-2.5 py-1 text-xs"
          )}
        >
          <span>✋</span>
          {!compact && <span>Hand</span>}
        </div>
      )}
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          style={
            videoFilter && videoFilter !== "none"
              ? { filter: videoFilter }
              : undefined
          }
          className={cn(
            "h-full w-full object-cover",
            screenSharing && "object-contain bg-black",
            isSelf && !screenSharing && "scale-x-[-1]",
            !hasVideo && "hidden"
          )}
        />
      )}

      {!hasVideo && (
        <div
          className={cn(
            "flex max-w-full flex-col items-center px-2",
            compact ? "gap-1" : "gap-3"
          )}
        >
          <Avatar
            className={cn(
              "border-2 border-wa-green/40 shadow-md",
              compact ? "h-11 w-11" : "h-20 w-20"
            )}
          >
            <AvatarImage src={photo || "/user.png"} alt={name} />
            <AvatarFallback
              className={cn(
                "bg-wa-green/20 font-semibold text-white",
                compact ? "text-sm" : "text-xl"
              )}
            >
              {name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {!compact && (
            <span className="max-w-full truncate text-sm font-medium text-white/90">
              {name}
            </span>
          )}
        </div>
      )}

      {/* Bottom label */}
      <div
        className={cn(
          "absolute flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-black/55 font-medium text-white backdrop-blur",
          compact
            ? "bottom-1.5 left-1.5 max-w-[calc(100%-0.75rem)] px-2 py-0.5 text-[10px]"
            : "bottom-3 left-3 px-2.5 py-1 text-xs"
        )}
      >
        <span className="min-w-0 truncate">
          {compact ? (isSelf ? "You" : name.split(" ")[0] || name) : `${name}${isSelf ? " (You)" : ""}`}
        </span>
        {isHost && !compact && (
          <span className="shrink-0 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase">
            Host
          </span>
        )}
        {screenSharing && (
          <ScreenShare className={cn("shrink-0 text-wa-green", compact ? "h-2.5 w-2.5" : "h-3 w-3")} />
        )}
      </div>

      {/* Top right status icons */}
      <div
        className={cn(
          "absolute flex items-center gap-1.5",
          compact ? "right-1.5 top-1.5" : "right-3 top-3"
        )}
      >
        {muted && (
          <span
            className={cn(
              "flex items-center justify-center rounded-full bg-rose-600/90 text-white",
              compact ? "h-5 w-5" : "h-7 w-7"
            )}
          >
            <MicOff className={compact ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} />
          </span>
        )}
      </div>
    </div>
  );
};

export const CallProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext();
  const { data: people = [] } = usePeopleQuery();
  const { data: activeCalls = EMPTY_CALLS } = useQuery<ActiveCallRoom[]>({
    queryKey: queryKeys.activeCalls,
    enabled: Boolean(user?.uid),
    staleTime: 2500,
    refetchInterval: 2500,
    refetchIntervalInBackground: false,
    initialData: EMPTY_CALLS,
    queryFn: async () => {
      const data = await apiRequest<{ activeCalls: ActiveCallRoom[] }>(
        "/api/calls"
      );
      return data.activeCalls;
    },
  });

  const [currentCall, setCurrentCall] = useState<CurrentCallState | null>(null);
  const [incoming, setIncoming] = useState<IncomingInvite | null>(null);
  const incomingRef = useRef<IncomingInvite | null>(null);
  useEffect(() => {
    incomingRef.current = incoming;
  }, [incoming]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<
    Record<string, RemotePeerMedia>
  >({});
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<CallFilterId>("none");
  const [selectedBg, setSelectedBg] = useState<CallBackgroundId>("default");
  const [callPanel, setCallPanel] = useState<
    "none" | "people" | "effects" | "chat" | "reactions" | "more"
  >("none");
  const [callMessages, setCallMessages] = useState<CallChatMessage[]>([]);
  const [callChatDraft, setCallChatDraft] = useState("");
  const [unreadCallChat, setUnreadCallChat] = useState(0);
  const [floatingReactions, setFloatingReactions] = useState<
    FloatingReaction[]
  >([]);
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [whiteboardRemoteScene, setWhiteboardRemoteScene] = useState<string | null>(null);
  const [whiteboardClearTick, setWhiteboardClearTick] = useState(0);
  const [whiteboardCursors, setWhiteboardCursors] = useState<
    Record<string, RemoteWhiteboardCursor>
  >({});
  const [minimized, setMinimized] = useState(false);
  const [desktopFullscreen, setDesktopFullscreen] = useState(false);
  const [floatRect, setFloatRect] = useState<{
    x: number | null;
    y: number | null;
    w: number;
    h: number;
  }>({ x: null, y: null, w: 700, h: 500 });
  const dragStateRef = useRef<{
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const [rotatedLandscape, setRotatedLandscape] = useState(false);
  const [peerAnswered, setPeerAnswered] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [mainZoomed, setMainZoomed] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const ringStopRef = useRef<(() => void) | null>(null);
  const [layoutMode, setLayoutMode] = useState<"spotlight" | "grid">("spotlight");
  const [pinnedUserId, setPinnedUserId] = useState<string | null>(null);
  const callPanelRef = useRef<"none" | "people" | "effects" | "chat" | "reactions" | "more">("none");
  useEffect(() => {
    callPanelRef.current = callPanel;
  }, [callPanel]);

  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const currentCallRef = useRef<CurrentCallState | null>(null);
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const endedCallIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    currentCallRef.current = currentCall;
  }, [currentCall]);

  useEffect(() => {
    if (!currentCall) return;
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [currentCall]);

  const stopAllMedia = useCallback(() => {
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    for (const pc of pcsRef.current.values()) {
      pc.close();
    }
    pcsRef.current.clear();
    pendingIceRef.current.clear();
    setLocalStream(null);
    setScreenStream(null);
    setRemotePeers({});
    setScreenSharing(false);
    setMuted(false);
    setCameraOff(false);
    setMinimized(false);
    setElapsedSec(0);
  }, []);

  const acquireMedia = useCallback(async (mode: CallMode, role: "host" | "participant" | "viewer") => {
    if (mode === "stream" && role === "viewer") {
      return null;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast("No camera/mic available — joined in listen-only mode");
      return null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === "video" || mode === "stream",
      });
      return stream;
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        if (mode !== "audio") {
          toast("Camera unavailable — joined with audio only");
          setCameraOff(true);
        }
        return audioOnly;
      } catch {
        toast("Microphone/camera unavailable — joined in listen/watch mode");
        setMuted(true);
        setCameraOff(true);
        return null;
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string, peerName: string, peerPhoto: string, callId: string, channelId: string) => {
      const existing = pcsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcsRef.current.set(peerId, pc);

      setRemotePeers((prev) => ({
        ...prev,
        [peerId]: prev[peerId] ?? {
          userId: peerId,
          userName: peerName || "Member",
          userPhoto: peerPhoto || "/user.png",
          stream: null,
          muted: false,
          cameraOff: false,
          screenSharing: false,
        },
      }));

      const stream = localStreamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      } else {
        // Ensure receive-only viewers negotiate audio/video tracks properly.
        pc.addTransceiver("audio", { direction: "recvonly" });
        pc.addTransceiver("video", { direction: "recvonly" });
      }

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (!remoteStream) return;
        setRemotePeers((prev) => ({
          ...prev,
          [peerId]: {
            ...(prev[peerId] ?? {
              userId: peerId,
              userName: peerName || "Member",
              userPhoto: peerPhoto || "/user.png",
              muted: false,
              cameraOff: false,
              screenSharing: false,
            }),
            stream: remoteStream,
          },
        }));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal({
            type: "ice",
            callId,
            channelId,
            targetUserId: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      return pc;
    },
    []
  );

  const endCallLocally = useCallback(() => {
    ringStopRef.current?.();
    ringStopRef.current = null;
    stopAllMedia();
    setCurrentCall(null);
    setIncoming(null);
    setMinimized(false);
    setPeerAnswered(false);
    setChromeVisible(true);
    setMainZoomed(false);
    setHandRaised(false);
    setCallPanel("none");
    setCallMessages([]);
    setCallChatDraft("");
    setUnreadCallChat(0);
    setFloatingReactions([]);
    setPinnedUserId(null);
    setLayoutMode("spotlight");
    setDesktopFullscreen(false);
    setFloatRect({ x: null, y: null, w: 700, h: 500 });
    setWhiteboardOpen(false);
    setWhiteboardRemoteScene(null);
    setWhiteboardClearTick(0);
    setWhiteboardCursors({});
    setRotatedLandscape(false);
    try {
      screen.orientation?.unlock?.();
    } catch {
      // Ignore unsupported orientation API.
    }
  }, [stopAllMedia]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (drag.mode === "move") {
        const nextX = Math.max(0, Math.min(vw - drag.origW, drag.origX + dx));
        const nextY = Math.max(0, Math.min(vh - drag.origH, drag.origY + dy));
        setFloatRect((prev) => ({ ...prev, x: nextX, y: nextY }));
      } else {
        // Resizing from top-left handle keeps bottom-right anchored naturally.
        const maxW = Math.min(vw - 16, 1280);
        const maxH = Math.min(vh - 16, 900);
        const nextW = Math.max(380, Math.min(maxW, drag.origW - dx));
        const nextH = Math.max(280, Math.min(maxH, drag.origH - dy));
        const nextX = Math.max(8, drag.origX + (drag.origW - nextW));
        const nextY = Math.max(8, drag.origY + (drag.origH - nextH));
        setFloatRect({ x: nextX, y: nextY, w: nextW, h: nextH });
      }
    };
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const beginFloatDrag = (
    mode: "move" | "resize",
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (desktopFullscreen || rotatedLandscape || window.innerWidth < 640) return;
    if (mode === "move" && (e.target as HTMLElement).closest("button")) return;
    const origW = floatRect.w;
    const origH = floatRect.h;
    const origX = floatRect.x ?? Math.max(16, window.innerWidth - origW - 16);
    const origY = floatRect.y ?? Math.max(16, window.innerHeight - origH - 16);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
      origW,
      origH,
    };
  };

  const toggleLandscapeRotate = useCallback(async () => {
    const next = !rotatedLandscape;
    setRotatedLandscape(next);
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: "landscape" | "portrait") => Promise<void>;
        unlock?: () => void;
      };
      if (next) {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen?.().catch(() => {});
        }
        await orientation.lock?.("landscape");
      } else {
        await orientation.lock?.("portrait").catch(() => {});
        orientation.unlock?.();
        if (document.fullscreenElement) {
          await document.exitFullscreen?.().catch(() => {});
        }
      }
    } catch {
      // Browser (e.g. iOS Safari) blocks orientation.lock — CSS landscape fallback handles it.
    }
  }, [rotatedLandscape]);

  const spawnFloatingReaction = useCallback(
    (emoji: string, senderName: string) => {
      const id = `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const leftPct = 20 + Math.floor(Math.random() * 60);
      setFloatingReactions((prev) => [
        ...prev.slice(-12),
        { id, emoji, senderName, leftPct },
      ]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
      }, 2400);
    },
    []
  );

  const handleWhiteboardSceneChange = useCallback((serialized: string) => {
    const active = currentCallRef.current;
    if (!active) return;
    void sendSignal({
      type: "media",
      callId: active.callId,
      channelId: active.channelId,
      whiteboardScene: serialized,
    });
  }, []);

  const handleWhiteboardCursorMove = useCallback(
    (point: { x: number; y: number }) => {
      const active = currentCallRef.current;
      if (!active) return;
      void sendSignal({
        type: "media",
        callId: active.callId,
        channelId: active.channelId,
        whiteboardCursor: point,
      });
    },
    []
  );

  const handleWhiteboardClear = useCallback(() => {
    const active = currentCallRef.current;
    if (!active) return;
    void sendSignal({
      type: "media",
      callId: active.callId,
      channelId: active.channelId,
      whiteboardClear: true,
    });
  }, []);

  const toggleHandRaise = useCallback(() => {
    const active = currentCallRef.current;
    if (!active) return;
    const next = !handRaised;
    setHandRaised(next);
    void sendSignal({
      type: "media",
      callId: active.callId,
      channelId: active.channelId,
      handRaised: next,
    });
  }, [handRaised]);

  const sendCallReaction = useCallback(
    (emoji: string) => {
      const active = currentCallRef.current;
      if (!active) return;
      spawnFloatingReaction(emoji, "You");
      void sendSignal({
        type: "media",
        callId: active.callId,
        channelId: active.channelId,
        reactionEmoji: emoji,
      });
      setCallPanel("none");
    },
    [spawnFloatingReaction]
  );

  const sendCallChatMessage = useCallback(() => {
    const active = currentCallRef.current;
    const text = callChatDraft.trim();
    if (!active || !text || !user) return;
    const id = `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    setCallMessages((prev) => [
      ...prev,
      { id, senderId: user.uid, senderName: "You", text, time: now },
    ]);
    setCallChatDraft("");
    void sendSignal({
      type: "media",
      callId: active.callId,
      channelId: active.channelId,
      chatId: id,
      chatText: text,
    });
  }, [callChatDraft, user]);

  const invitePersonToCall = useCallback(
    (person: { uid: string; displayName: string }) => {
      const active = currentCallRef.current;
      if (!active) return;
      const nextRoomName = active.isDm ? "Group call" : active.roomName;
      if (active.isDm) {
        setCurrentCall((prev) =>
          prev ? { ...prev, isDm: false, roomName: nextRoomName } : prev
        );
      }
      void sendSignal({
        type: "invite",
        callId: active.callId,
        channelId: active.channelId,
        roomName: nextRoomName,
        mode: active.mode,
        isDm: false,
        convertToGroup: true,
        targetUserId: person.uid,
        role: "participant",
      });
      toast.success(
        active.isDm
          ? `Added ${person.displayName} — converted to group call`
          : `Invited ${person.displayName} to the call`
      );
      setCallPanel("none");
    },
    []
  );

  const leaveCall = useCallback(() => {
    const active = currentCallRef.current;
    if (active) {
      endedCallIdsRef.current.add(active.callId);
      void sendSignal({
        type: "leave",
        callId: active.callId,
        channelId: active.channelId,
      });
    }
    endCallLocally();
  }, [endCallLocally]);

  const startCall = useCallback(
    async ({
      channelId,
      roomName,
      mode,
      isDm,
    }: {
      channelId: string;
      roomName: string;
      mode: CallMode;
      isDm: boolean;
    }) => {
      if (currentCallRef.current) {
        toast.error("You are already in a call");
        return;
      }

      const callId = `call-${crypto.randomUUID()}`;
      const stream = await acquireMedia(mode, "host");
      localStreamRef.current = stream;
      setLocalStream(stream);
      setElapsedSec(0);
      setCameraOff(mode === "audio" || !stream?.getVideoTracks().length);
      setMuted(!stream?.getAudioTracks().length);

      const state: CurrentCallState = {
        callId,
        channelId,
        roomName,
        mode,
        role: "host",
        isDm,
      };
      currentCallRef.current = state;
      setCurrentCall(state);

      void sendSignal({
        type: "invite",
        callId,
        channelId,
        roomName,
        mode,
        isDm,
        role: "host",
        muted: !stream?.getAudioTracks().length,
        cameraOff: mode === "audio" || !stream?.getVideoTracks().length,
      });

      toast.success(
        mode === "stream"
          ? isDm
            ? `Streaming directly to ${roomName}`
            : `You're live in ${roomName}!`
          : isDm
            ? `Direct calling ${roomName}...`
            : `Starting group ${mode} call in ${roomName}...`
      );
    },
    [acquireMedia]
  );

  const joinCall = useCallback(
    async (room: ActiveCallRoom) => {
      if (currentCallRef.current?.callId === room.callId) return;
      // Stop ringtone & close ringing screen immediately on pickup (before mic/camera prompt).
      ringStopRef.current?.();
      ringStopRef.current = null;
      setIncoming(null);
      setPeerAnswered(true);

      if (currentCallRef.current) {
        leaveCall();
      }

      const role = room.mode === "stream" ? "viewer" : "participant";
      const stream = await acquireMedia(room.mode, role);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setElapsedSec(0);
      setCameraOff(
        role === "viewer" ||
          room.mode === "audio" ||
          !stream?.getVideoTracks().length
      );
      setMuted(role === "viewer" || !stream?.getAudioTracks().length);

      const displayRoomName =
        room.isDm && room.hostId !== user?.uid ? room.hostName : room.roomName;

      const state: CurrentCallState = {
        callId: room.callId,
        channelId: room.channelId,
        roomName: displayRoomName,
        mode: room.mode,
        role,
        isDm: room.isDm,
      };
      currentCallRef.current = state;
      setCurrentCall(state);
      setChromeVisible(true);
      setMainZoomed(false);

      void sendSignal({
        type: "join",
        callId: room.callId,
        channelId: room.channelId,
        roomName: room.roomName,
        mode: room.mode,
        isDm: room.isDm,
        role,
        muted: role === "viewer" || !stream?.getAudioTracks().length,
        cameraOff:
          role === "viewer" ||
          room.mode === "audio" ||
          !stream?.getVideoTracks().length,
      });
    },
    [acquireMedia, leaveCall, user?.uid]
  );

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream || stream.getAudioTracks().length === 0) return;
    const nextMuted = !muted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setMuted(nextMuted);
    if (currentCallRef.current) {
      void sendSignal({
        type: "media",
        callId: currentCallRef.current.callId,
        channelId: currentCallRef.current.channelId,
        muted: nextMuted,
      });
    }
  }, [muted]);

  const replaceVideoTrackOnPeers = useCallback(async (newTrack: MediaStreamTrack | null) => {
    const active = currentCallRef.current;
    for (const [peerId, pc] of pcsRef.current.entries()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      } else if (newTrack && localStreamRef.current) {
        pc.addTrack(newTrack, localStreamRef.current);
        if (active) {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            void sendSignal({
              type: "offer",
              callId: active.callId,
              channelId: active.channelId,
              targetUserId: peerId,
              sdp: offer,
            });
          } catch {
            // Ignore transient renegotiation failure.
          }
        }
      }
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    let stream = localStreamRef.current;
    const existingVideoTracks = stream?.getVideoTracks() ?? [];

    // Audio-only call: request camera on demand when turning video on.
    if (cameraOff && existingVideoTracks.length === 0) {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        toast.error("Camera not available in this browser");
        return;
      }
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        const newVideoTrack = camStream.getVideoTracks()[0];
        if (!newVideoTrack) return;

        if (!stream) {
          stream = new MediaStream([newVideoTrack]);
          localStreamRef.current = stream;
          setLocalStream(stream);
        } else {
          stream.addTrack(newVideoTrack);
          setLocalStream(new MediaStream(stream.getTracks()));
        }

        await replaceVideoTrackOnPeers(newVideoTrack);
        setCameraOff(false);
        if (currentCallRef.current) {
          void sendSignal({
            type: "media",
            callId: currentCallRef.current.callId,
            channelId: currentCallRef.current.channelId,
            cameraOff: false,
          });
        }
      } catch {
        toast.error("Camera permission denied or unavailable");
      }
      return;
    }

    if (existingVideoTracks.length === 0) return;

    const nextOff = !cameraOff;
    for (const track of existingVideoTracks) {
      track.enabled = !nextOff;
    }
    setCameraOff(nextOff);
    if (currentCallRef.current) {
      void sendSignal({
        type: "media",
        callId: currentCallRef.current.callId,
        channelId: currentCallRef.current.channelId,
        cameraOff: nextOff,
      });
    }
  }, [cameraOff, replaceVideoTrackOnPeers]);

  const toggleScreenShare = useCallback(async () => {
    if (!currentCallRef.current) return;

    if (screenSharing) {
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
      await replaceVideoTrackOnPeers(camTrack);
      setScreenStream(null);
      setScreenSharing(false);
      void sendSignal({
        type: "media",
        callId: currentCallRef.current.callId,
        channelId: currentCallRef.current.channelId,
        screenSharing: false,
      });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error("Screen sharing is not supported in this browser");
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const displayTrack = displayStream.getVideoTracks()[0];
      if (!displayTrack) return;

      screenTrackRef.current = displayTrack;
      await replaceVideoTrackOnPeers(displayTrack);
      setScreenStream(displayStream);
      setScreenSharing(true);
      setCameraOff(false);

      void sendSignal({
        type: "media",
        callId: currentCallRef.current.callId,
        channelId: currentCallRef.current.channelId,
        screenSharing: true,
        cameraOff: false,
      });

      displayTrack.onended = () => {
        screenTrackRef.current = null;
        const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
        void replaceVideoTrackOnPeers(camTrack);
        setScreenStream(null);
        setScreenSharing(false);
        if (currentCallRef.current) {
          void sendSignal({
            type: "media",
            callId: currentCallRef.current.callId,
            channelId: currentCallRef.current.channelId,
            screenSharing: false,
          });
        }
      };
    } catch {
      // User cancelled screen picker.
    }
  }, [screenSharing, replaceVideoTrackOnPeers]);

  // Listen to WebRTC signaling events dispatched by useRealtimeEvents
  useEffect(() => {
    const handler = (event: Event) => {
      const signal = (event as CustomEvent<CallSignalPayload>).detail;
      if (!signal) return;
      const active = currentCallRef.current;

      if (signal.type === "invite") {
        if (active) return;
        // Ignore stale or out-of-order invite signals for calls that already ended.
        if (endedCallIdsRef.current.has(signal.callId)) return;
        if (signal.createdAt) {
          const ageMs = Date.now() - new Date(signal.createdAt).getTime();
          if (!Number.isNaN(ageMs) && ageMs > 40_000) return;
        }
        setIncoming({
          callId: signal.callId,
          channelId: signal.channelId,
          roomName: signal.isDm
            ? signal.fromUserName
            : signal.roomName || signal.fromUserName,
          mode: signal.mode ?? "audio",
          isDm: Boolean(signal.isDm),
          fromUserId: signal.fromUserId,
          fromUserName: signal.fromUserName,
          fromUserPhoto: signal.fromUserPhoto,
        });
        return;
      }

      if (signal.type === "leave") {
        endedCallIdsRef.current.add(signal.callId);
        if (incomingRef.current?.callId === signal.callId) {
          setIncoming(null);
        }
        if (active?.callId === signal.callId) {
          if (active.isDm) {
            endCallLocally();
            toast("Call ended", {
              icon: <PhoneOff className="h-4 w-4 text-rose-500" />,
            });
            return;
          }
          const pc = pcsRef.current.get(signal.fromUserId);
          if (pc) {
            pc.close();
            pcsRef.current.delete(signal.fromUserId);
          }
          setRemotePeers((prev) => {
            const copy = { ...prev };
            delete copy[signal.fromUserId];
            return copy;
          });
        }
        return;
      }

      if (signal.type === "decline" && active?.callId === signal.callId) {
        endedCallIdsRef.current.add(signal.callId);
        toast(`${signal.fromUserName} declined the call`, {
          icon: <PhoneOff className="h-4 w-4 text-rose-500" />,
        });
        if (active.isDm) {
          endCallLocally();
        }
        return;
      }

      if (!active || active.callId !== signal.callId) return;

      if (signal.type === "media") {
        if (signal.convertToGroup && active.isDm) {
          setCurrentCall((prev) =>
            prev
              ? {
                  ...prev,
                  isDm: false,
                  roomName: signal.roomName || "Group call",
                }
              : prev
          );
        }
        if (signal.reactionEmoji) {
          spawnFloatingReaction(signal.reactionEmoji, signal.fromUserName);
        }
        if (signal.whiteboardClear) {
          setWhiteboardRemoteScene("[]");
          setWhiteboardClearTick((t) => t + 1);
        }
        // Buffer remote board state in background WITHOUT auto-opening Excalidraw
        // until the user explicitly clicks the Whiteboard button themselves.
        if (signal.whiteboardScene) {
          setWhiteboardRemoteScene(signal.whiteboardScene);
        }
        if (signal.whiteboardCursor) {
          const { x, y } = signal.whiteboardCursor;
          setWhiteboardCursors((prev) => ({
            ...prev,
            [signal.fromUserId]: {
              userId: signal.fromUserId,
              username: signal.fromUserName,
              avatarUrl: signal.fromUserPhoto || undefined,
              x,
              y,
              updatedAt: Date.now(),
            },
          }));
        }
        if (signal.chatText && signal.chatId) {
          const now = new Date().toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit",
          });
          setCallMessages((prev) => {
            if (prev.some((m) => m.id === signal.chatId)) return prev;
            return [
              ...prev,
              {
                id: signal.chatId!,
                senderId: signal.fromUserId,
                senderName: signal.fromUserName,
                text: signal.chatText!,
                time: now,
              },
            ];
          });
          if (callPanelRef.current !== "chat") {
            setUnreadCallChat((c) => c + 1);
          }
        }
        setRemotePeers((prev) => {
          const existing = prev[signal.fromUserId];
          if (!existing) return prev;
          return {
            ...prev,
            [signal.fromUserId]: {
              ...existing,
              muted: signal.muted ?? existing.muted,
              cameraOff: signal.cameraOff ?? existing.cameraOff,
              screenSharing: signal.screenSharing ?? existing.screenSharing,
              handRaised: signal.handRaised ?? existing.handRaised,
            },
          };
        });
        return;
      }

      if (signal.type === "join") {
        setPeerAnswered(true);
        ringStopRef.current?.();
        ringStopRef.current = null;
        void (async () => {
          const pc = createPeerConnection(
            signal.fromUserId,
            signal.fromUserName,
            signal.fromUserPhoto,
            active.callId,
            active.channelId
          );
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          void sendSignal({
            type: "offer",
            callId: active.callId,
            channelId: active.channelId,
            targetUserId: signal.fromUserId,
            sdp: offer,
          });
        })();
        return;
      }

      if (signal.type === "offer" && signal.sdp) {
        void (async () => {
          const existingPc = pcsRef.current.get(signal.fromUserId);
          if (existingPc) {
            existingPc.close();
            pcsRef.current.delete(signal.fromUserId);
          }
          const pc = createPeerConnection(
            signal.fromUserId,
            signal.fromUserName,
            signal.fromUserPhoto,
            active.callId,
            active.channelId
          );
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp!));
          const queued = pendingIceRef.current.get(signal.fromUserId) ?? [];
          pendingIceRef.current.delete(signal.fromUserId);
          for (const candidate of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          void sendSignal({
            type: "answer",
            callId: active.callId,
            channelId: active.channelId,
            targetUserId: signal.fromUserId,
            sdp: answer,
          });
        })();
        return;
      }

      if (signal.type === "answer" && signal.sdp) {
        setPeerAnswered(true);
        ringStopRef.current?.();
        ringStopRef.current = null;
        const pc = pcsRef.current.get(signal.fromUserId);
        if (pc) {
          void (async () => {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp!));
            const queued = pendingIceRef.current.get(signal.fromUserId) ?? [];
            pendingIceRef.current.delete(signal.fromUserId);
            for (const candidate of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
          })();
        }
        return;
      }

      if (signal.type === "ice" && signal.candidate) {
        const pc = pcsRef.current.get(signal.fromUserId);
        if (pc && pc.remoteDescription) {
          void pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } else {
          const list = pendingIceRef.current.get(signal.fromUserId) ?? [];
          list.push(signal.candidate);
          pendingIceRef.current.set(signal.fromUserId, list);
        }
      }
    };

    window.addEventListener("convo:call-signal", handler);
    return () => window.removeEventListener("convo:call-signal", handler);
  }, [createPeerConnection, endCallLocally, spawnFloatingReaction]);

  const peerList = Object.values(remotePeers);
  const totalCount = peerList.length + 1;

  // Notify realtime poller to switch between fast handshake polling (350ms) and idle/active polling.
  useEffect(() => {
    const phase =
      (incoming && !currentCall) || (currentCall && peerList.length === 0)
        ? "connecting"
        : currentCall
          ? "active"
          : "idle";
    window.dispatchEvent(
      new CustomEvent("convo:call-state", { detail: { phase } })
    );
  }, [incoming, currentCall, peerList.length]);

  // Play up to 5 phone rings (Web Audio API) for incoming calls and outgoing 1:1 DM calls.
  useEffect(() => {
    const isIncomingRinging = Boolean(incoming && !currentCall);
    const isOutgoingDmRinging = Boolean(
      currentCall?.isDm &&
        currentCall.role === "host" &&
        peerList.length === 0 &&
        !peerAnswered
    );
    if (!isIncomingRinging && !isOutgoingDmRinging) return;

    const MAX_RINGS = 5;
    const RING_ON_MS = 1100;
    const RING_INTERVAL_MS = 3200;

    let cancelled = false;
    let ringCount = 0;
    let audioCtx: AudioContext | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const playSingleRing = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") {
          void audioCtx.resume().catch(() => {});
        }

        const now = audioCtx.currentTime;

        if (isIncomingRinging) {
          // Receiver: distinct bright melodic chime pattern (modern mobile ringtone)
          const notes = [523.25, 659.25, 783.99, 659.25]; // C5 -> E5 -> G5 -> E5
          const noteDur = 0.22;
          notes.forEach((freq, idx) => {
            if (!audioCtx) return;
            const start = now + idx * (noteDur + 0.04);
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.18, start + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDur);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(start);
            osc.stop(start + noteDur + 0.02);
          });
        } else {
          // Caller: soft low classic ringback tone ("tuut... tuut...")
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(425, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
          gain.gain.setValueAtTime(0.055, now + RING_ON_MS / 1000 - 0.06);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + RING_ON_MS / 1000);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now);
          osc.stop(now + RING_ON_MS / 1000);
        }
      } catch {
        // Ignore autoplay restrictions before user interaction.
      }
    };

    const scheduleNextRing = () => {
      if (cancelled) return;
      ringCount += 1;
      if (ringCount > MAX_RINGS) {
        if (isIncomingRinging) {
          setIncoming(null);
        } else if (isOutgoingDmRinging) {
          toast("No answer", {
            icon: <PhoneOff className="h-4 w-4 text-rose-500" />,
          });
          leaveCall();
        }
        return;
      }
      playSingleRing();
      timer = setTimeout(scheduleNextRing, RING_INTERVAL_MS);
    };

    const stopNow = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };
    ringStopRef.current = stopNow;

    scheduleNextRing();

    return () => {
      stopNow();
      if (ringStopRef.current === stopNow) {
        ringStopRef.current = null;
      }
    };
  }, [incoming, currentCall, peerList.length, peerAnswered, leaveCall]);
  const gridCols =
    totalCount <= 1
      ? "grid-cols-1 max-w-2xl"
      : totalCount === 2
        ? "grid-cols-1 md:grid-cols-2 max-w-5xl"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl";

  return (
    <CallContext.Provider
      value={{ activeCalls, currentCall, startCall, joinCall, leaveCall }}
    >
      {children}

      {/* Incoming Call / Live Stream Ringing Screen (full-screen WhatsApp style on mobile, floating card on desktop) */}
      {incoming && !currentCall && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-[#0f292e] via-[#0b141a] to-[#0b141a] px-6 pb-[calc(2.75rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))] text-white sm:inset-auto sm:bottom-5 sm:right-5 sm:block sm:w-[330px] sm:animate-scale-up-center sm:rounded-2xl sm:border sm:border-wa-divider sm:bg-[#111b21] sm:bg-none sm:p-4 sm:shadow-2xl"
        >
          {/* Mobile top header */}
          <div className="flex flex-col items-center gap-1 text-center sm:hidden">
            <span className="text-[11px] font-medium tracking-wide text-white/60">
              End-to-end encrypted
            </span>
          </div>

          {/* Caller profile & status */}
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:gap-3 sm:text-left">
            <div className="relative">
              <span className="absolute -inset-2 animate-ping rounded-full bg-wa-green/30 sm:inset-0 sm:bg-wa-green/40" />
              <span className="absolute -inset-4 hidden animate-pulse rounded-full bg-wa-green/10 sm:hidden" />
              <Avatar className="relative h-28 w-28 border-4 border-wa-green/60 shadow-2xl sm:h-12 sm:w-12 sm:border-2 sm:border-wa-green sm:shadow-none">
                <AvatarImage
                  src={incoming.fromUserPhoto || "/user.png"}
                  alt={incoming.fromUserName}
                />
                <AvatarFallback className="bg-wa-green/20 text-3xl font-semibold text-white sm:text-sm">
                  {incoming.fromUserName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 sm:flex-1">
              <p className="truncate text-2xl font-semibold tracking-tight sm:text-sm sm:tracking-normal">
                {incoming.fromUserName}
              </p>
              <p className="mt-1.5 flex items-center justify-center gap-1.5 text-sm text-white/75 sm:mt-0 sm:justify-start sm:text-xs">
                {incoming.mode === "stream" ? (
                  <>
                    <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white sm:text-[9px]">
                      LIVE
                    </span>
                    <span className="truncate">
                      {incoming.isDm
                        ? "Direct live stream"
                        : `Live stream in ${incoming.roomName}`}
                    </span>
                  </>
                ) : incoming.mode === "video" ? (
                  <span>
                    {incoming.isDm
                      ? "Incoming video call..."
                      : `Group video call in ${incoming.roomName}`}
                  </span>
                ) : (
                  <span>
                    {incoming.isDm
                      ? "Incoming voice call..."
                      : `Group voice call in ${incoming.roomName}`}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Action buttons: large WhatsApp circles on mobile, compact pills on desktop */}
          <div className="flex items-center justify-around gap-6 sm:mt-4 sm:justify-stretch sm:gap-2">
            <div className="flex flex-col items-center gap-2 sm:flex-1 sm:flex-row sm:gap-0">
              <button
                type="button"
                onClick={() => {
                  endedCallIdsRef.current.add(incoming.callId);
                  ringStopRef.current?.();
                  ringStopRef.current = null;
                  void sendSignal({
                    type: "decline",
                    callId: incoming.callId,
                    channelId: incoming.channelId,
                  });
                  setIncoming(null);
                }}
                aria-label="Decline call"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl transition hover:bg-rose-700 active:scale-95 sm:h-auto sm:w-full sm:gap-1.5 sm:py-2 sm:text-xs sm:font-semibold sm:shadow-none"
              >
                <PhoneOff className="h-7 w-7 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Decline</span>
              </button>
              <span className="text-xs font-medium text-white/80 sm:hidden">
                Decline
              </span>
            </div>

            <div className="flex flex-col items-center gap-2 sm:flex-1 sm:flex-row sm:gap-0">
              <button
                type="button"
                onClick={() =>
                  void joinCall({
                    callId: incoming.callId,
                    channelId: incoming.channelId,
                    roomName: incoming.roomName,
                    mode: incoming.mode,
                    hostId: incoming.fromUserId,
                    hostName: incoming.fromUserName,
                    hostPhoto: incoming.fromUserPhoto,
                    isDm: incoming.isDm,
                    startedAt: new Date().toISOString(),
                    participants: [],
                  })
                }
                aria-label={incoming.mode === "stream" ? "Watch live" : "Accept call"}
                className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-wa-green text-white shadow-xl transition hover:bg-wa-teal active:scale-95 sm:h-auto sm:w-full sm:animate-none sm:gap-1.5 sm:py-2 sm:text-xs sm:font-semibold sm:shadow-none"
              >
                {incoming.mode === "stream" ? (
                  <Radio className="h-7 w-7 sm:h-4 sm:w-4" />
                ) : incoming.mode === "video" ? (
                  <Video className="h-7 w-7 sm:h-4 sm:w-4" />
                ) : (
                  <Phone className="h-7 w-7 sm:h-4 sm:w-4" />
                )}
                <span className="hidden sm:inline">
                  {incoming.mode === "stream" ? "Watch live" : "Accept"}
                </span>
              </button>
              <span className="text-xs font-medium text-white/80 sm:hidden">
                {incoming.mode === "stream" ? "Watch" : "Accept"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Minimized Floating Call Bar */}
      {currentCall && minimized && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-50 flex items-center gap-3 rounded-full border border-white/15 bg-[#111b21]/95 px-4 py-2.5 text-white shadow-2xl backdrop-blur-md sm:bottom-5 sm:right-5 sm:bg-[#111b21]">
          {currentCall.mode === "stream" ? (
            <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase">
              LIVE
            </span>
          ) : (
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-wa-badge" />
          )}
          <div className="text-xs">
            <p className="font-semibold">{currentCall.roomName}</p>
            <p className="text-white/65">{formatDuration(elapsedSec)}</p>
          </div>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand call"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={leaveCall}
            aria-label="Leave call"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Full-Screen Call / Live Stream Overlay (full-screen on mobile; floating window alongside chats on desktop with fullscreen toggle) */}
      {currentCall && !minimized && (
        <div
          role="dialog"
          aria-modal={desktopFullscreen ? "true" : undefined}
          style={
            !desktopFullscreen && !rotatedLandscape
              ? ({
                  "--call-w": `${floatRect.w}px`,
                  "--call-h": `${floatRect.h}px`,
                  ...(floatRect.x !== null && floatRect.y !== null
                    ? { "--call-x": `${floatRect.x}px`, "--call-y": `${floatRect.y}px` }
                    : {}),
                } as React.CSSProperties)
              : undefined
          }
          className={cn(
            "fixed z-50 flex flex-col bg-[#0b141a] text-white",
            rotatedLandscape
              ? "portrait:left-1/2 portrait:top-1/2 portrait:h-[100dvw] portrait:w-[100dvh] portrait:-translate-x-1/2 portrait:-translate-y-1/2 portrait:rotate-90 landscape:inset-0 sm:inset-0 sm:h-auto sm:w-auto sm:translate-x-0 sm:translate-y-0 sm:rotate-0"
              : "inset-0",
            !desktopFullscreen &&
              !rotatedLandscape &&
              (floatRect.x !== null && floatRect.y !== null
                ? "sm:inset-auto sm:left-[var(--call-x)] sm:top-[var(--call-y)] sm:h-[var(--call-h)] sm:w-[var(--call-w)] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-white/15 sm:shadow-2xl"
                : "sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[var(--call-h)] sm:w-[var(--call-w)] sm:max-h-[calc(100dvh-2rem)] sm:max-w-[calc(100vw-2rem)] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-white/15 sm:shadow-2xl")
          )}
        >
          {/* Desktop top-left resize grip handle */}
          {!desktopFullscreen && !rotatedLandscape && (
            <div
              onPointerDown={(e) => beginFloatDrag("resize", e)}
              title="Drag to resize call window"
              aria-hidden="true"
              className="absolute left-0 top-0 z-40 hidden h-5 w-5 cursor-nwse-resize items-start justify-start p-1 text-white/40 hover:text-white/80 sm:flex"
            >
              <span className="h-2 w-2 rounded-tl-[2px] border-l-2 border-t-2 border-current" />
            </div>
          )}
          {/* Top hover hot-zone (reveals header when hidden) */}
          {!chromeVisible && callPanel === "none" && !whiteboardOpen && (
            <div
              onMouseEnter={() => setChromeVisible(true)}
              onClick={() => setChromeVisible(true)}
              aria-hidden="true"
              className="absolute inset-x-0 top-0 z-30 h-8 cursor-pointer"
            />
          )}

          {/* Top Bar (slides off top when immersive mode hides chrome) */}
          <header
            onPointerDown={(e) => beginFloatDrag("move", e)}
            className={cn(
              "absolute inset-x-0 top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b141a]/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-all duration-300 ease-out landscape:min-h-11 landscape:py-1 sm:min-h-16 sm:px-5",
              !desktopFullscreen && !rotatedLandscape && "sm:cursor-grab sm:active:cursor-grabbing",
              chromeVisible || callPanel !== "none" || whiteboardOpen
                ? "translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-full opacity-0"
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              {currentCall.mode === "stream" ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide sm:px-2.5 sm:py-1 sm:text-[11px]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  LIVE
                </span>
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-wa-green/20 text-wa-green sm:h-9 sm:w-9">
                  {currentCall.mode === "video" ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <Phone className="h-4 w-4" />
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <h2 className="truncate text-sm font-semibold leading-tight sm:text-base">
                    {currentCall.roomName}
                  </h2>
                  <span className="hidden shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80 sm:inline-flex">
                    {currentCall.isDm ? "Direct" : "Group"}
                  </span>
                </div>
                <p className="truncate text-[11px] text-white/65 sm:text-xs">
                  {formatDuration(elapsedSec)} &bull;{" "}
                  {currentCall.isDm ? (
                    <span>
                      {peerList.length > 0 ? "Connected" : "Ringing..."}
                    </span>
                  ) : (
                    <>
                      <Users className="mr-1 inline h-3 w-3" />
                      {totalCount}{" "}
                      {currentCall.mode === "stream" ? "watching" : "in call"}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => void toggleLandscapeRotate()}
                title={
                  rotatedLandscape ? "Return to portrait" : "Rotate to landscape"
                }
                aria-label={
                  rotatedLandscape ? "Return to portrait" : "Rotate to landscape"
                }
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full transition",
                  rotatedLandscape
                    ? "bg-wa-green text-white hover:bg-wa-teal"
                    : "bg-white/10 hover:bg-white/20 sm:hidden"
                )}
              >
                {rotatedLandscape ? (
                  <RotateCcw className="h-4 w-4" />
                ) : (
                  <RotateCw className="h-4 w-4" />
                )}
              </button>
              {peerList.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setLayoutMode((m) => (m === "spotlight" ? "grid" : "spotlight"))
                  }
                  title={
                    layoutMode === "spotlight"
                      ? "Switch to grid layout"
                      : "Switch to full-screen layout"
                  }
                  aria-label={
                    layoutMode === "spotlight"
                      ? "Switch to grid layout"
                      : "Switch to full-screen layout"
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  {layoutMode === "spotlight" ? (
                    <LayoutGrid className="h-4 w-4" />
                  ) : (
                    <Maximize className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDesktopFullscreen((v) => !v)}
                title={desktopFullscreen ? "Pop into floating window" : "Expand full screen"}
                aria-label={desktopFullscreen ? "Pop into floating window" : "Expand full screen"}
                className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex"
              >
                {desktopFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title="Minimize call"
                aria-label="Minimize call"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Adaptive Media Grid + Optional In-Call Side Drawer */}
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            {/* Floating Emoji Reactions */}
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
              {floatingReactions.map((rx) => (
                <div
                  key={rx.id}
                  style={{ left: `${rx.leftPct}%` }}
                  className="animate-call-reaction-float absolute bottom-4 flex flex-col items-center gap-0.5 drop-shadow-lg"
                >
                  <span className="text-4xl leading-none">{rx.emoji}</span>
                  <span className="rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                    {rx.senderName}
                  </span>
                </div>
              ))}
            </div>

            {whiteboardOpen ? (
              <div className="hidden min-h-0 flex-1 flex-col pt-14 pb-20 sm:flex sm:pt-16">
                <CallWhiteboard
                  remoteScene={whiteboardRemoteScene}
                  remoteClearTick={whiteboardClearTick}
                  remoteCursors={whiteboardCursors}
                  onSceneChange={handleWhiteboardSceneChange}
                  onCursorMove={handleWhiteboardCursorMove}
                  onClear={handleWhiteboardClear}
                  onClose={() => {
                    setWhiteboardOpen(false);
                    setDesktopFullscreen(false);
                  }}
                />
              </div>
            ) : null}

            <div className={cn("contents", whiteboardOpen && "sm:hidden")}>
            {(() => {
              const selfFilterCss =
                VIDEO_FILTERS.find((f) => f.id === selectedFilter)?.css ?? "none";
              const selfBgClass =
                CALL_BACKGROUNDS.find((b) => b.id === selectedBg)?.className ??
                "bg-[#202c33]";
              const selfId = user?.uid ?? "self";
              const participants = [
                {
                  id: selfId,
                  stream: screenSharing && screenStream ? screenStream : localStream,
                  name: user?.displayName ?? "You",
                  photo: user?.photoURL || "/user.png",
                  muted,
                  cameraOff: cameraOff && !screenSharing,
                  screenSharing,
                  handRaised,
                  videoFilter: selfFilterCss,
                  bgClassName: selfBgClass,
                  isSelf: true,
                  isHost: currentCall.role === "host",
                },
                ...peerList.map((peer) => ({
                  id: peer.userId,
                  stream: peer.stream,
                  name: peer.userName,
                  photo: peer.userPhoto,
                  muted: peer.muted,
                  cameraOff: peer.cameraOff,
                  screenSharing: peer.screenSharing,
                  handRaised: Boolean(peer.handRaised),
                  videoFilter: "none",
                  bgClassName: "bg-[#202c33]",
                  isSelf: false,
                  isHost: false,
                })),
              ];

              const useSpotlight =
                layoutMode === "spotlight" && participants.length >= 2;

              if (useSpotlight) {
                const defaultFocusId = peerList[0]?.userId ?? selfId;
                const activeFocusId =
                  pinnedUserId && participants.some((p) => p.id === pinnedUserId)
                    ? pinnedUserId
                    : defaultFocusId;
                const focused =
                  participants.find((p) => p.id === activeFocusId) ??
                  participants[0]!;
                const others = participants.filter((p) => p.id !== focused.id);

                return (
                  <div
                    onClick={() => setChromeVisible((v) => !v)}
                    onDoubleClick={() => setMainZoomed((z) => !z)}
                    className={cn(
                      "relative flex min-h-0 flex-1 items-center justify-center touch-pan-x touch-pan-y",
                      mainZoomed ? "overflow-auto" : "overflow-hidden",
                      chromeVisible || callPanel !== "none" || whiteboardOpen
                        ? "sm:p-4 sm:pt-16 sm:pb-24"
                        : "p-0"
                    )}
                  >
                    <VideoTile
                      stream={focused.stream}
                      name={focused.name}
                      photo={focused.photo}
                      muted={focused.muted}
                      cameraOff={focused.cameraOff}
                      screenSharing={focused.screenSharing}
                      handRaised={focused.handRaised}
                      videoFilter={focused.videoFilter}
                      bgClassName={focused.bgClassName}
                      isSelf={focused.isSelf}
                      isHost={focused.isHost}
                      className={cn(
                        "max-h-none rounded-none border-0 transition-transform duration-200 sm:rounded-2xl sm:border sm:border-white/10",
                        mainZoomed
                          ? "h-full w-full origin-center scale-[2] cursor-zoom-out"
                          : "h-full w-full"
                      )}
                    />

                    {/* Subtle zoom indicator pill when zoomed in */}
                    {mainZoomed && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMainZoomed(false);
                        }}
                        className="absolute left-3 top-16 z-20 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur"
                      >
                        2× Zoom • Tap to reset
                      </button>
                    )}

                    {/* Corner PiP thumbnails — tap any tile to swap it into full screen */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        "thin-scrollbar absolute right-3 z-20 flex max-h-[60%] flex-col gap-2 overflow-y-auto transition-all duration-300 sm:right-6",
                        chromeVisible || callPanel !== "none" || whiteboardOpen
                          ? "bottom-24 sm:bottom-24"
                          : "bottom-4 sm:bottom-6"
                      )}
                    >
                      {others.map((tile) => (
                        <VideoTile
                          key={tile.id}
                          stream={tile.stream}
                          name={tile.name}
                          photo={tile.photo}
                          muted={tile.muted}
                          cameraOff={tile.cameraOff}
                          screenSharing={tile.screenSharing}
                          handRaised={tile.handRaised}
                          videoFilter={tile.videoFilter}
                          bgClassName={tile.bgClassName}
                          isSelf={tile.isSelf}
                          isHost={tile.isHost}
                          compact
                          onClick={() => setPinnedUserId(tile.id)}
                          className="h-32 w-24 sm:h-36 sm:w-52"
                        />
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-3 sm:p-5">
                  <div className={cn("grid w-full gap-3 sm:gap-4", gridCols)}>
                    {participants.map((tile) => (
                      <VideoTile
                        key={tile.id}
                        stream={tile.stream}
                        name={tile.name}
                        photo={tile.photo}
                        muted={tile.muted}
                        cameraOff={tile.cameraOff}
                        screenSharing={tile.screenSharing}
                        handRaised={tile.handRaised}
                        videoFilter={tile.videoFilter}
                        bgClassName={tile.bgClassName}
                        isSelf={tile.isSelf}
                        isHost={tile.isHost}
                        onClick={
                          participants.length >= 2
                            ? () => {
                                setPinnedUserId(tile.id);
                                setLayoutMode("spotlight");
                              }
                            : undefined
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })()}
            </div>

            {/* In-Call Chat Drawer (bottom sheet on mobile, side drawer on desktop) */}
            {callPanel === "chat" && (
              <aside className="absolute inset-x-0 bottom-20 z-40 flex h-[60dvh] shrink-0 flex-col rounded-t-3xl border-t border-white/15 bg-[#111b21] shadow-2xl sm:static sm:h-auto sm:w-80 sm:rounded-none sm:border-l sm:border-t-0 sm:pt-16 sm:pb-20 sm:shadow-none">
                <div
                  aria-hidden="true"
                  className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/25 sm:hidden"
                />
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                  <h3 className="text-sm font-semibold">In-call messages</h3>
                  <button
                    type="button"
                    onClick={() => setCallPanel("none")}
                    aria-label="Close chat"
                    className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="thin-scrollbar flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
                  {callMessages.length === 0 ? (
                    <p className="py-8 text-center text-white/50">
                      Messages sent here are visible to everyone in this call.
                    </p>
                  ) : (
                    callMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          "rounded-xl px-3 py-2",
                          msg.senderId === user?.uid
                            ? "ml-6 bg-wa-green/25 text-white"
                            : "mr-6 bg-white/10 text-white"
                        )}
                      >
                        <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-white/60">
                          <span className="font-semibold text-white/85">
                            {msg.senderName}
                          </span>
                          <span>{msg.time}</span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendCallChatMessage();
                  }}
                  className="flex items-center gap-2 border-t border-white/10 p-3"
                >
                  <input
                    type="text"
                    value={callChatDraft}
                    onChange={(e) => setCallChatDraft(e.target.value)}
                    placeholder="Send a message..."
                    className="min-w-0 flex-1 rounded-full bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-wa-green"
                  />
                  <button
                    type="submit"
                    disabled={!callChatDraft.trim()}
                    aria-label="Send message"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-wa-green text-white transition hover:bg-wa-teal disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </aside>
            )}

            {/* Add People Popover */}
            {callPanel === "people" && (
              <div className="absolute inset-x-2 bottom-2 z-40 rounded-3xl border border-white/15 bg-[#182229] p-4 text-white shadow-2xl sm:inset-auto sm:bottom-3 sm:left-1/2 sm:w-80 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:rounded-2xl sm:p-3">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/25 sm:hidden"
                />
                <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                  <div>
                    <h3 className="text-sm font-semibold">Add people</h3>
                    {currentCall.isDm && (
                      <p className="text-[11px] text-white/55">
                        Converts this direct call into a group call
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCallPanel("none")}
                    aria-label="Close add people"
                    className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <ul className="thin-scrollbar max-h-60 space-y-1 overflow-y-auto">
                  {people
                    .filter((p) => p.uid !== user?.uid)
                    .map((person) => {
                      const alreadyInCall = Boolean(remotePeers[person.uid]);
                      return (
                        <li
                          key={person.uid}
                          className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar className="h-8 w-8 border border-white/10">
                              <AvatarImage
                                src={person.photoURL || "/user.png"}
                                alt={person.displayName}
                              />
                              <AvatarFallback className="bg-wa-green/20 text-[10px]">
                                {person.displayName.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="truncate text-xs font-medium">
                              {person.displayName}
                            </span>
                          </div>
                          {alreadyInCall ? (
                            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/60">
                              In call
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => invitePersonToCall(person)}
                              className="shrink-0 rounded-full bg-wa-green px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-wa-teal"
                            >
                              Add
                            </button>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}

            {/* Effects (Background & Video Filters) Popover */}
            {callPanel === "effects" && (
              <div className="absolute inset-x-2 bottom-2 z-40 rounded-3xl border border-white/15 bg-[#182229] p-4 text-white shadow-2xl sm:inset-auto sm:bottom-3 sm:left-1/2 sm:w-80 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:rounded-2xl sm:p-3.5">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/25 sm:hidden"
                />
                <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="text-sm font-semibold">
                    Background & filters
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCallPanel("none")}
                    aria-label="Close effects"
                    className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/55">
                      Video filter
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {VIDEO_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSelectedFilter(f.id)}
                          className={cn(
                            "rounded-lg border px-2 py-1.5 text-xs font-medium transition",
                            selectedFilter === f.id
                              ? "border-wa-green bg-wa-green/20 text-white"
                              : "border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/55">
                      Background
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CALL_BACKGROUNDS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setSelectedBg(bg.id)}
                          className={cn(
                            "flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition",
                            selectedBg === bg.id
                              ? "border-wa-green bg-wa-green/20 text-white"
                              : "border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
                          )}
                        >
                          <span
                            className={cn(
                              "h-3 w-3 shrink-0 rounded-full border border-white/25",
                              bg.className
                            )}
                          />
                          <span className="truncate">{bg.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* More Tools Popover (mobile-first bottom sheet) */}
            {callPanel === "more" && (
              <div className="absolute inset-x-2 bottom-2 z-40 rounded-3xl border border-white/15 bg-[#182229] p-4 text-white shadow-2xl sm:inset-auto sm:bottom-3 sm:left-1/2 sm:w-80 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:rounded-2xl sm:p-3.5">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/25 sm:hidden"
                />
                <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="text-sm font-semibold">More tools</h3>
                  <button
                    type="button"
                    onClick={() => setCallPanel("none")}
                    aria-label="Close more tools"
                    className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setCallPanel("people")}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-white/90 transition hover:bg-white/15"
                  >
                    <UserPlus className="h-5 w-5 text-wa-green" />
                    <span className="truncate">Add people</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleHandRaise();
                      setCallPanel("none");
                    }}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 transition",
                      handRaised
                        ? "bg-amber-400 text-black"
                        : "bg-white/8 text-white/90 hover:bg-white/15"
                    )}
                  >
                    <Hand className="h-5 w-5" />
                    <span className="truncate">
                      {handRaised ? "Lower hand" : "Raise hand"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCallPanel("reactions")}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-white/90 transition hover:bg-white/15"
                  >
                    <Smile className="h-5 w-5 text-amber-300" />
                    <span className="truncate">Reactions</span>
                  </button>
                  {currentCall.role !== "viewer" &&
                    typeof navigator !== "undefined" &&
                    Boolean(navigator.mediaDevices?.getDisplayMedia) && (
                      <button
                        type="button"
                        onClick={() => {
                          void toggleScreenShare();
                          setCallPanel("none");
                        }}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 transition",
                          screenSharing
                            ? "bg-wa-green text-white"
                            : "bg-white/8 text-white/90 hover:bg-white/15"
                        )}
                      >
                        {screenSharing ? (
                          <ScreenShareOff className="h-5 w-5" />
                        ) : (
                          <ScreenShare className="h-5 w-5 text-sky-300" />
                        )}
                        <span className="truncate">
                          {screenSharing ? "Stop share" : "Share"}
                        </span>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setCallPanel("effects")}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-white/90 transition hover:bg-white/15"
                  >
                    <Sparkles className="h-5 w-5 text-purple-300" />
                    <span className="truncate">BG &amp; filters</span>
                  </button>
                  {peerList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setLayoutMode((m) =>
                          m === "spotlight" ? "grid" : "spotlight"
                        );
                        setCallPanel("none");
                      }}
                      className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-white/90 transition hover:bg-white/15"
                    >
                      {layoutMode === "spotlight" ? (
                        <LayoutGrid className="h-5 w-5 text-emerald-300" />
                      ) : (
                        <Maximize className="h-5 w-5 text-emerald-300" />
                      )}
                      <span className="truncate">
                        {layoutMode === "spotlight" ? "Grid view" : "Full screen"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Reactions Picker Popover */}
            {callPanel === "reactions" && (
              <div className="absolute bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-[#182229] px-3 py-2 shadow-2xl">
                {CALL_REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => sendCallReaction(emoji)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-xl transition hover:scale-125 hover:bg-white/10"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bottom hover hot-zone (reveals footer when hidden) */}
          {!chromeVisible && callPanel === "none" && !whiteboardOpen && (
            <div
              onMouseEnter={() => setChromeVisible(true)}
              onClick={() => setChromeVisible(true)}
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 z-30 h-8 cursor-pointer"
            />
          )}

          {/* Control Bar (slides off bottom when immersive mode hides chrome) */}
          <footer
            className={cn(
              "absolute inset-x-0 bottom-0 z-30 flex min-h-20 shrink-0 items-center justify-around gap-2 border-t border-white/10 bg-[#111b21]/92 px-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md transition-all duration-300 ease-out landscape:min-h-14 landscape:py-1.5 sm:justify-center sm:gap-3 sm:pb-2.5",
              chromeVisible || callPanel !== "none" || whiteboardOpen
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-full opacity-0"
            )}
          >
            {currentCall.role !== "viewer" && (
              <>
                <button
                  type="button"
                  onClick={toggleMute}
                  title={muted ? "Unmute mic" : "Mute mic"}
                  aria-label={muted ? "Unmute mic" : "Mute mic"}
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition",
                    muted
                      ? "bg-rose-600/90 text-white hover:bg-rose-600"
                      : "bg-white/15 text-white hover:bg-white/25"
                  )}
                >
                  {muted ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  title={cameraOff ? "Start camera" : "Stop camera"}
                  aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition",
                    cameraOff
                      ? "bg-rose-600/90 text-white hover:bg-rose-600"
                      : "bg-white/15 text-white hover:bg-white/25"
                  )}
                >
                  {cameraOff ? (
                    <VideoOff className="h-5 w-5" />
                  ) : (
                    <Video className="h-5 w-5" />
                  )}
                </button>

                {typeof navigator !== "undefined" &&
                  Boolean(navigator.mediaDevices?.getDisplayMedia) && (
                    <button
                      type="button"
                      onClick={() => void toggleScreenShare()}
                      title={screenSharing ? "Stop sharing" : "Share screen"}
                      aria-label={
                        screenSharing ? "Stop sharing screen" : "Share screen"
                      }
                      className={cn(
                        "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                        screenSharing
                          ? "bg-wa-green text-white hover:bg-wa-teal"
                          : "bg-white/15 text-white hover:bg-white/25"
                      )}
                    >
                      {screenSharing ? (
                        <ScreenShareOff className="h-5 w-5" />
                      ) : (
                        <ScreenShare className="h-5 w-5" />
                      )}
                    </button>
                  )}
              </>
            )}

            <button
              type="button"
              onClick={() =>
                setCallPanel((p) => (p === "people" ? "none" : "people"))
              }
              title="Add people"
              aria-label="Add people"
              className={cn(
                "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                callPanel === "people"
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <UserPlus className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleHandRaise}
              title={handRaised ? "Lower hand" : "Raise hand"}
              aria-label={handRaised ? "Lower hand" : "Raise hand"}
              className={cn(
                "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                handRaised
                  ? "bg-amber-400 text-black hover:bg-amber-300"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <Hand className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                setCallPanel((p) => (p === "reactions" ? "none" : "reactions"))
              }
              title="Send reaction"
              aria-label="Send reaction"
              className={cn(
                "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                callPanel === "reactions"
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <Smile className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setWhiteboardOpen((prev) => {
                  const next = !prev;
                  setDesktopFullscreen(next);
                  return next;
                });
              }}
              title={whiteboardOpen ? "Close whiteboard" : "Open whiteboard"}
              aria-label={whiteboardOpen ? "Close whiteboard" : "Open whiteboard"}
              className={cn(
                "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                whiteboardOpen
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <PenTool className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                setCallPanel((p) => (p === "effects" ? "none" : "effects"))
              }
              title="Background & filters"
              aria-label="Background and filters"
              className={cn(
                "hidden h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:flex",
                callPanel === "effects"
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <Sparkles className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                setCallPanel((p) => {
                  const next = p === "chat" ? "none" : "chat";
                  if (next === "chat") setUnreadCallChat(0);
                  return next;
                })
              }
              title="In-call messages"
              aria-label="In-call messages"
              className={cn(
                "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition",
                callPanel === "chat"
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <MessageSquare className="h-5 w-5" />
              {unreadCallChat > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCallChat}
                </span>
              )}
            </button>

            {/* Mobile More Tools button */}
            <button
              type="button"
              onClick={() =>
                setCallPanel((p) => (p === "more" ? "none" : "more"))
              }
              title="More tools"
              aria-label="More tools"
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition sm:hidden",
                callPanel === "more" ||
                  callPanel === "people" ||
                  callPanel === "effects" ||
                  callPanel === "reactions" ||
                  handRaised
                  ? "bg-wa-green text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={leaveCall}
              aria-label="End or leave call"
              className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 sm:px-6"
            >
              <PhoneOff className="h-5 w-5" />
              <span className="hidden sm:inline">
                {currentCall.mode === "stream" ? "Leave" : "End"}
              </span>
            </button>
          </footer>
        </div>
      )}
    </CallContext.Provider>
  );
};

export default CallProvider;
