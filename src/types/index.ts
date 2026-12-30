export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  about?: string;
  lastSeenAt?: string;
  online?: boolean;
  blockedUserIds?: string[];
}

export interface ForumChannel {
  id: string;
  name: string;
  description: string;
  icon: "hash" | "code" | "coffee" | "megaphone" | "sparkles" | "users";
  color: string;
  type?: "group" | "dm";
  participants?: string[];
  lastMessage: string;
  lastMessageEncrypted?: boolean;
  lastMessageCiphertext?: string;
  lastMessageIv?: string;
  lastMessageHasImage?: boolean;
  lastSenderId?: string;
  lastSenderName: string;
  lastMessageTime: string;
  messageCount: number;
  disappearingSeconds?: number;
  updatedAt: string;
}

export interface MessageReplyPreview {
  id: string;
  senderName: string;
  text: string;
  hasImage?: boolean;
}

export interface CallEventMeta {
  callId: string;
  mode: CallMode;
  isDm: boolean;
  status: "active" | "completed" | "missed" | "declined";
  invitedCount: number;
  participantCount: number;
  durationSec?: number;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  userImg: string;
  text: string;
  img: string;
  imgIv?: string;
  imgMime?: string;
  encrypted?: boolean;
  alg?: "AES-256-GCM" | "";
  iv?: string;
  ciphertext?: string;
  keyFingerprint?: string;
  replyTo?: MessageReplyPreview | null;
  callEvent?: CallEventMeta | null;
  forwarded?: boolean;
  edited?: boolean;
  editedAt?: string;
  deleted?: boolean;
  reactions?: Record<string, string[]>;
  time: string;
  createdAt: string;
}

export interface StatusItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  kind: "text" | "image";
  text: string;
  bgColor: string;
  mediaUrl: string;
  viewerIds: string[];
  createdAt: string;
  expiresAt: string;
}

export interface ReelComment {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  createdAt: string;
}

export interface ReelItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  caption: string;
  likedBy: string[];
  comments: ReelComment[];
  createdAt: string;
}

export interface ContactSubmissionPayload {
  name?: string;
  email?: string;
  subject: string;
  message: string;
}

export type CallMode = "audio" | "video" | "stream";

export interface CallParticipant {
  userId: string;
  userName: string;
  userPhoto: string;
  role: "host" | "participant" | "viewer";
  muted: boolean;
  cameraOff: boolean;
  screenSharing: boolean;
  handRaised?: boolean;
}

export interface ActiveCallRoom {
  callId: string;
  channelId: string;
  roomName: string;
  mode: CallMode;
  hostId: string;
  hostName: string;
  hostPhoto: string;
  isDm: boolean;
  allowedUserIds?: string[];
  startedAt: string;
  participants: CallParticipant[];
}

export type CallSignalType =
  | "invite"
  | "join"
  | "offer"
  | "answer"
  | "ice"
  | "leave"
  | "decline"
  | "media";

export interface CallSignalPayload {
  id?: string;
  createdAt?: string;
  type: CallSignalType;
  callId: string;
  channelId: string;
  roomName?: string;
  mode?: CallMode;
  isDm?: boolean;
  fromUserId: string;
  fromUserName: string;
  fromUserPhoto: string;
  targetUserId?: string;
  role?: "host" | "participant" | "viewer";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  muted?: boolean;
  cameraOff?: boolean;
  screenSharing?: boolean;
  handRaised?: boolean;
  reactionEmoji?: string;
  chatText?: string;
  chatId?: string;
  convertToGroup?: boolean;
  whiteboardScene?: string;
  whiteboardClear?: boolean;
  whiteboardCursor?: { x: number; y: number };
}

export interface CallLogItem {
  id: string;
  callId: string;
  channelId: string;
  roomName: string;
  mode: CallMode;
  isDm: boolean;
  callerId: string;
  callerName: string;
  callerPhoto: string;
  participantIds: string[];
  allowedUserIds?: string[];
  status: "active" | "completed" | "missed" | "declined";
  startedAt: string;
  endedAt?: string;
}

export interface BroadcastPost {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  mediaUrl: string;
  reactions: Record<string, string[]>;
  createdAt: string;
}

export interface BroadcastChannelItem {
  id: string;
  name: string;
  description: string;
  color: string;
  verified: boolean;
  ownerId: string;
  ownerName: string;
  followerIds: string[];
  posts: BroadcastPost[];
  createdAt: string;
  updatedAt: string;
}

export interface RealtimeEventMap {
  "forum:message": {
    channelId: string;
    message: ChatMessage;
    lastMessage: string;
    lastSenderId?: string;
    lastSenderName: string;
    lastMessageTime: string;
    messageCount: number;
  };
  "forum:message-updated": {
    channelId: string;
    message: ChatMessage;
    lastMessage?: string;
    lastMessageTime?: string;
  };
  "forum:channel": {
    channel: ForumChannel;
  };
  "forum:channel-updated": {
    channel: ForumChannel;
  };
  "forum:channel-cleared": {
    channelId: string;
  };
  "forum:presence": {
    onlineCount: number;
    onlineUserIds: string[];
    lastSeenMap: Record<string, string>;
  };
  "typing:update": {
    channelId: string;
    userId: string;
    userName: string;
    isTyping: boolean;
  };
  "call:signal": CallSignalPayload;
  "calls:update": {
    activeCalls: ActiveCallRoom[];
  };
  "status:created": {
    status: StatusItem;
  };
  "status:deleted": {
    statusId: string;
  };
  "reel:created": {
    reel: ReelItem;
  };
  "reel:updated": {
    reel: ReelItem;
  };
  "reel:deleted": {
    reelId: string;
  };
  "broadcast:created": {
    channel: BroadcastChannelItem;
  };
  "broadcast:updated": {
    channel: BroadcastChannelItem;
  };
  "broadcast:deleted": {
    channelId: string;
  };
  "contact:created": {
    submissionId: string;
  };
}

export type RealtimeEventName = keyof RealtimeEventMap;
