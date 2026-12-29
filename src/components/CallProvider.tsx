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
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Radio,
  ScreenShare,
  ScreenShareOff,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  return { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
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

interface RemotePeerMedia {
  userId: string;
  userName: string;
  userPhoto: string;
  stream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  screenSharing: boolean;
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
  isSelf = false,
  isHost = false,
}: {
  stream: MediaStream | null;
  name: string;
  photo: string;
  muted?: boolean;
  cameraOff?: boolean;
  screenSharing?: boolean;
  isSelf?: boolean;
  isHost?: boolean;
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
    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#202c33] shadow-lg">
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className={cn(
            "h-full w-full object-cover",
            screenSharing && "object-contain bg-black",
            isSelf && !screenSharing && "scale-x-[-1]",
            !hasVideo && "hidden"
          )}
        />
      )}

      {!hasVideo && (
        <div className="flex flex-col items-center gap-3">
          <Avatar className="h-20 w-20 border-2 border-wa-green/40 shadow-md">
            <AvatarImage src={photo || "/user.png"} alt={name} />
            <AvatarFallback className="bg-wa-green/20 text-xl font-semibold text-white">
              {name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium text-white/90">{name}</span>
        </div>
      )}

      {/* Bottom label */}
      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
        <span>
          {name}
          {isSelf ? " (You)" : ""}
        </span>
        {isHost && (
          <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase">
            Host
          </span>
        )}
        {screenSharing && (
          <ScreenShare className="h-3 w-3 text-wa-green" />
        )}
      </div>

      {/* Top right status icons */}
      <div className="absolute right-3 top-3 flex items-center gap-1.5">
        {muted && (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-600/90 text-white">
            <MicOff className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
};

export const CallProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext();
  const { data: activeCalls = EMPTY_CALLS } = useQuery<ActiveCallRoom[]>({
    queryKey: queryKeys.activeCalls,
    enabled: Boolean(user?.uid),
    staleTime: Infinity,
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
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<
    Record<string, RemotePeerMedia>
  >({});
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const currentCallRef = useRef<CurrentCallState | null>(null);
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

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

  const leaveCall = useCallback(() => {
    const active = currentCallRef.current;
    if (active) {
      void sendSignal({
        type: "leave",
        callId: active.callId,
        channelId: active.channelId,
      });
    }
    stopAllMedia();
    setCurrentCall(null);
  }, [stopAllMedia]);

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

      const state: CurrentCallState = {
        callId: room.callId,
        channelId: room.channelId,
        roomName: room.roomName,
        mode: room.mode,
        role,
        isDm: room.isDm,
      };
      currentCallRef.current = state;
      setCurrentCall(state);
      setIncoming(null);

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
    [acquireMedia, leaveCall]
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

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) return;
    const nextOff = !cameraOff;
    for (const track of stream.getVideoTracks()) {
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
  }, [cameraOff]);

  const replaceVideoTrackOnPeers = useCallback(async (newTrack: MediaStreamTrack | null) => {
    for (const pc of pcsRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      } else if (newTrack && localStreamRef.current) {
        pc.addTrack(newTrack, localStreamRef.current);
      }
    }
  }, []);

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
        setIncoming({
          callId: signal.callId,
          channelId: signal.channelId,
          roomName: signal.roomName || signal.fromUserName,
          mode: signal.mode ?? "audio",
          isDm: Boolean(signal.isDm),
          fromUserId: signal.fromUserId,
          fromUserName: signal.fromUserName,
          fromUserPhoto: signal.fromUserPhoto,
        });
        return;
      }

      if (signal.type === "leave") {
        if (incoming?.callId === signal.callId) {
          setIncoming(null);
        }
        if (active?.callId === signal.callId) {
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
        toast(`${signal.fromUserName} declined the call`);
        return;
      }

      if (!active || active.callId !== signal.callId) return;

      if (signal.type === "media") {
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
            },
          };
        });
        return;
      }

      if (signal.type === "join") {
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
  }, [createPeerConnection, incoming?.callId]);

  const peerList = Object.values(remotePeers);
  const totalCount = peerList.length + 1;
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

      {/* Incoming Call / Live Stream Ringing Banner */}
      {incoming && !currentCall && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed bottom-5 right-5 z-50 w-[330px] animate-scale-up-center rounded-2xl border border-wa-divider bg-[#111b21] p-4 text-white shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <span className="absolute inset-0 animate-ping rounded-full bg-wa-green/40" />
              <Avatar className="relative h-12 w-12 border-2 border-wa-green">
                <AvatarImage
                  src={incoming.fromUserPhoto || "/user.png"}
                  alt={incoming.fromUserName}
                />
                <AvatarFallback>
                  {incoming.fromUserName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {incoming.fromUserName}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-white/75">
                {incoming.mode === "stream" ? (
                  <>
                    <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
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
                      ? "Incoming direct video call"
                      : `Group video call in ${incoming.roomName}`}
                  </span>
                ) : (
                  <span>
                    {incoming.isDm
                      ? "Incoming direct audio call"
                      : `Group voice call in ${incoming.roomName}`}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                void sendSignal({
                  type: "decline",
                  callId: incoming.callId,
                  channelId: incoming.channelId,
                });
                setIncoming(null);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-600 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              <PhoneOff className="h-4 w-4" />
              <span>Decline</span>
            </button>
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
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-wa-green py-2 text-xs font-semibold text-white transition hover:bg-wa-teal"
            >
              {incoming.mode === "stream" ? (
                <Radio className="h-4 w-4" />
              ) : incoming.mode === "video" ? (
                <Video className="h-4 w-4" />
              ) : (
                <Phone className="h-4 w-4" />
              )}
              <span>
                {incoming.mode === "stream" ? "Watch live" : "Accept"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Minimized Floating Call Bar */}
      {currentCall && minimized && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full border border-white/15 bg-[#111b21] px-4 py-2.5 text-white shadow-2xl">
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

      {/* Full-Screen Call / Live Stream Overlay */}
      {currentCall && !minimized && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col bg-[#0b141a] text-white"
        >
          {/* Top Bar */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
            <div className="flex items-center gap-3">
              {currentCall.mode === "stream" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  LIVE
                </span>
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-wa-green/20 text-wa-green">
                  {currentCall.mode === "video" ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <Phone className="h-4 w-4" />
                  )}
                </span>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold leading-tight">
                    {currentCall.roomName}
                  </h2>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80">
                    {currentCall.isDm ? "Direct" : "Group"}
                  </span>
                </div>
                <p className="text-xs text-white/65">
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

            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize call"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </header>

          {/* Adaptive Media Grid */}
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-5">
            <div className={cn("grid w-full gap-4", gridCols)}>
              <VideoTile
                stream={screenSharing && screenStream ? screenStream : localStream}
                name={user?.displayName ?? "You"}
                photo={user?.photoURL || "/user.png"}
                muted={muted}
                cameraOff={cameraOff && !screenSharing}
                screenSharing={screenSharing}
                isSelf
                isHost={currentCall.role === "host"}
              />

              {peerList.map((peer) => (
                <VideoTile
                  key={peer.userId}
                  stream={peer.stream}
                  name={peer.userName}
                  photo={peer.userPhoto}
                  muted={peer.muted}
                  cameraOff={peer.cameraOff}
                  screenSharing={peer.screenSharing}
                />
              ))}
            </div>
          </div>

          {/* Control Bar */}
          <footer className="flex h-20 shrink-0 items-center justify-center gap-3 border-t border-white/10 bg-[#111b21] px-4">
            {currentCall.role !== "viewer" && (
              <>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute mic" : "Mute mic"}
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full transition",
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
                  onClick={toggleCamera}
                  aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full transition",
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

                <button
                  type="button"
                  onClick={() => void toggleScreenShare()}
                  aria-label={
                    screenSharing ? "Stop sharing screen" : "Share screen"
                  }
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full transition",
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
              </>
            )}

            <button
              type="button"
              onClick={leaveCall}
              aria-label="End or leave call"
              className="flex h-12 items-center gap-2 rounded-full bg-rose-600 px-6 text-sm font-semibold text-white transition hover:bg-rose-700"
            >
              <PhoneOff className="h-5 w-5" />
              <span>{currentCall.mode === "stream" ? "Leave" : "End"}</span>
            </button>
          </footer>
        </div>
      )}
    </CallContext.Provider>
  );
};

export default CallProvider;
