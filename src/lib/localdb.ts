import crypto from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isMongoConfigured } from "@/lib/mongodb";
import { mongoStore } from "@/lib/mongo-store";
import type {
  BroadcastChannelItem,
  BroadcastPost,
  CallEventMeta,
  CallLogItem,
  CallMode,
  CallSignalPayload,
  ChatMessage,
  ForumChannel,
  MessageReplyPreview,
  ReelComment,
  ReelItem,
  StatusItem,
  UserProfile,
} from "@/types";

export interface DbUser {
  id: string;
  displayName: string;
  email: string;
  passwordHash: string;
  photoURL: string;
  about: string;
  lastSeenAt?: string;
  blockedUserIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DbChannel {
  id: string;
  name: string;
  description: string;
  icon: ForumChannel["icon"];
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
  createdAt: string;
  updatedAt: string;
}

export interface DbMessage {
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

export interface DbCallSignal extends CallSignalPayload {
  id: string;
  createdAt: string;
  allowedUserIds?: string[];
  expiresAt: string;
}

const CALL_SIGNAL_TTL_MS = 2 * 60 * 1000;
const memoryCallSignals: DbCallSignal[] = [];

export interface DbContactSubmission {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface DbReport {
  id: string;
  reporterId: string;
  targetType: "user" | "channel";
  targetId: string;
  targetName: string;
  reason: string;
  details: string;
  createdAt: string;
}

interface LocalDatabaseSchema {
  users: DbUser[];
  channels: DbChannel[];
  messages: DbMessage[];
  statuses: StatusItem[];
  reels: ReelItem[];
  broadcastChannels: BroadcastChannelItem[];
  callLogs: CallLogItem[];
  reports: DbReport[];
  contacts: DbContactSubmission[];
}

const DB_DIR =
  process.env.DATA_DIR?.trim() ||
  (process.env.VERCEL
    ? "/tmp/convo-data"
    : path.join(process.cwd(), "data"));
const DB_PATH = path.join(DB_DIR, "convo-db.json");
const STATUS_TTL_MS = 24 * 60 * 60 * 1000;

export function formatTimeLabel(date: Date = new Date()): string {
  let hour = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minutes < 10 ? `0${minutes}` : minutes} ${ampm}`;
}

function createInitialDatabase(): LocalDatabaseSchema {
  const now = new Date().toISOString();
  const users: DbUser[] = [];

  const channels: DbChannel[] = [
    {
      id: "general",
      name: "General",
      description: "Open group chat for all members.",
      icon: "hash",
      color: "#00a884",
      type: "group",
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "tech",
      name: "Tech & Code",
      description: "Share builds, questions, bugs, and ideas.",
      icon: "code",
      color: "#0284c7",
      type: "group",
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "random",
      name: "Random",
      description: "Casual talk, memes, music, and everything else.",
      icon: "coffee",
      color: "#d97706",
      type: "group",
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "announcements",
      name: "Announcements",
      description: "Important updates and community highlights.",
      icon: "megaphone",
      color: "#7c3aed",
      type: "group",
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    users,
    channels,
    messages: [],
    statuses: [],
    reels: [],
    broadcastChannels: [],
    callLogs: [],
    reports: [],
    contacts: [],
  };
}

export function toUserProfile(doc: DbUser): UserProfile {
  return {
    uid: doc.id,
    displayName: doc.displayName,
    email: doc.email,
    photoURL: doc.photoURL || "/user.png",
    about: doc.about || "Hey there! I am using Convo.",
    lastSeenAt: doc.lastSeenAt ?? doc.updatedAt,
    blockedUserIds: doc.blockedUserIds ?? [],
  };
}

export function toForumChannel(doc: DbChannel): ForumChannel {
  return {
    id: doc.id,
    name: doc.name,
    description: doc.description,
    icon: doc.icon,
    color: doc.color,
    type: doc.type ?? "group",
    participants: doc.participants,
    lastMessage: doc.lastMessage,
    lastMessageEncrypted: Boolean(doc.lastMessageEncrypted),
    lastMessageCiphertext: doc.lastMessageCiphertext ?? "",
    lastMessageIv: doc.lastMessageIv ?? "",
    lastMessageHasImage: Boolean(doc.lastMessageHasImage),
    lastSenderId: doc.lastSenderId ?? "",
    lastSenderName: doc.lastSenderName,
    lastMessageTime: doc.lastMessageTime,
    messageCount: doc.messageCount,
    disappearingSeconds: doc.disappearingSeconds ?? 0,
    updatedAt: doc.updatedAt,
  };
}

export function toChatMessage(doc: DbMessage): ChatMessage {
  return {
    id: doc.id,
    channelId: doc.channelId,
    senderId: doc.senderId,
    senderName: doc.senderName,
    userImg: doc.userImg || "",
    text: doc.text,
    img: doc.img,
    imgIv: doc.imgIv ?? "",
    imgMime: doc.imgMime ?? "",
    encrypted: Boolean(doc.encrypted),
    alg: doc.alg ?? "",
    iv: doc.iv ?? "",
    ciphertext: doc.ciphertext ?? "",
    keyFingerprint: doc.keyFingerprint ?? "",
    replyTo: doc.replyTo ?? null,
    callEvent: doc.callEvent ?? null,
    forwarded: Boolean(doc.forwarded),
    edited: Boolean(doc.edited),
    editedAt: doc.editedAt,
    deleted: Boolean(doc.deleted),
    reactions: doc.reactions ?? {},
    time: doc.time,
    createdAt: doc.createdAt,
  };
}

declare global {
  var __convoFullDb: LocalDatabaseSchema | undefined;
  var __convoFullWriteQueue: Promise<void> | undefined;
}

function loadFromDisk(): LocalDatabaseSchema {
  if (existsSync(DB_PATH)) {
    try {
      const raw = readFileSync(DB_PATH, "utf-8");
      const parsed = JSON.parse(raw) as Partial<LocalDatabaseSchema>;
      if (
        Array.isArray(parsed.channels) &&
        parsed.channels.length > 0 &&
        Array.isArray(parsed.users)
      ) {
        return {
          users: parsed.users,
          channels: parsed.channels,
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          statuses: Array.isArray(parsed.statuses) ? parsed.statuses : [],
          reels: Array.isArray(parsed.reels) ? parsed.reels : [],
          broadcastChannels: Array.isArray(parsed.broadcastChannels)
            ? parsed.broadcastChannels
            : [],
          callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
        };
      }
    } catch (error) {
      console.error("Failed to read local DB, re-initializing:", error);
    }
  }
  const initial = createInitialDatabase();
  void persistToDisk(initial);
  return initial;
}

function getDb(): LocalDatabaseSchema {
  if (!globalThis.__convoFullDb) {
    globalThis.__convoFullDb = loadFromDisk();
  }
  return globalThis.__convoFullDb;
}

async function persistToDisk(snapshot: LocalDatabaseSchema): Promise<void> {
  const previous = globalThis.__convoFullWriteQueue ?? Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(async () => {
      await mkdir(DB_DIR, { recursive: true });
      const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
      await writeFile(tmpPath, JSON.stringify(snapshot, null, 2), "utf-8");
      await rename(tmpPath, DB_PATH);
    });
  globalThis.__convoFullWriteQueue = next;
  return next;
}

function slugifyChannelId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `room-${crypto.randomUUID().slice(0, 6)}`;
}

const fileLocalDb = {
  // --- Users ---
  async findUserById(id: string): Promise<DbUser | null> {
    return getDb().users.find((u) => u.id === id) ?? null;
  },

  async findUserByEmail(email: string): Promise<DbUser | null> {
    const normalized = email.trim().toLowerCase();
    return getDb().users.find((u) => u.email === normalized) ?? null;
  },

  async listUsers(query?: string): Promise<DbUser[]> {
    const q = query?.trim().toLowerCase() ?? "";
    return getDb()
      .users.filter((u) => !q || u.displayName.toLowerCase().includes(q))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  },

  async createUser(input: {
    displayName: string;
    email: string;
    passwordHash: string;
    photoURL?: string;
    about?: string;
  }): Promise<DbUser> {
    const db = getDb();
    const now = new Date().toISOString();
    const user: DbUser = {
      id: `usr-${crypto.randomUUID()}`,
      displayName: input.displayName.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      photoURL: input.photoURL || "/user.png",
      about: input.about || "Hey there! I am using Convo.",
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    await persistToDisk(db);
    return user;
  },

  async updateUser(
    id: string,
    patch: { displayName?: string; photoURL?: string; about?: string }
  ): Promise<DbUser | null> {
    const db = getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) return null;

    if (patch.displayName !== undefined && patch.displayName.trim()) {
      user.displayName = patch.displayName.trim().slice(0, 32);
    }
    if (patch.photoURL !== undefined && patch.photoURL.trim()) {
      user.photoURL = patch.photoURL.trim();
    }
    if (patch.about !== undefined) {
      user.about = patch.about.trim().slice(0, 120);
    }
    user.updatedAt = new Date().toISOString();
    await persistToDisk(db);
    return user;
  },

  async touchLastSeen(id: string): Promise<string> {
    const db = getDb();
    const now = new Date().toISOString();
    const user = db.users.find((u) => u.id === id);
    if (user) {
      user.lastSeenAt = now;
      await persistToDisk(db);
    }
    return now;
  },

  async getLastSeenMap(): Promise<Record<string, string>> {
    const map: Record<string, string> = {};
    for (const u of getDb().users) {
      map[u.id] = u.lastSeenAt ?? u.updatedAt;
    }
    return map;
  },

  // --- Channels / Groups / DMs ---
  async listChannels(forUserId?: string): Promise<DbChannel[]> {
    return getDb().channels.filter((c) => {
      if (c.type === "dm" && Array.isArray(c.participants)) {
        return forUserId ? c.participants.includes(forUserId) : false;
      }
      return true;
    });
  },

  async findChannelById(channelId: string): Promise<DbChannel | null> {
    return getDb().channels.find((c) => c.id === channelId) ?? null;
  },

  async createChannel(input: {
    name: string;
    description?: string;
    icon?: ForumChannel["icon"];
    color?: string;
  }): Promise<DbChannel> {
    const db = getDb();
    const baseId = slugifyChannelId(input.name);
    let id = baseId;
    let suffix = 2;
    while (db.channels.some((c) => c.id === id)) {
      id = `${baseId}-${suffix++}`;
    }

    const now = new Date().toISOString();
    const channel: DbChannel = {
      id,
      name: input.name.trim(),
      description:
        input.description?.trim() || "Group discussion room for members.",
      icon: input.icon ?? "users",
      color: input.color ?? "#00a884",
      type: "group",
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.channels.push(channel);
    await persistToDisk(db);
    return channel;
  },

  async getOrCreateDirectChannel(
    userA: DbUser,
    userB: DbUser
  ): Promise<{ channel: DbChannel; created: boolean }> {
    const db = getDb();
    const sorted = [userA.id, userB.id].sort();
    const dmId = `dm-${sorted[0]}-${sorted[1]}`;
    const existing = db.channels.find((c) => c.id === dmId);
    if (existing) {
      return { channel: existing, created: false };
    }

    const now = new Date().toISOString();
    const channel: DbChannel = {
      id: dmId,
      name: `${userA.displayName} & ${userB.displayName}`,
      description: "Direct encrypted conversation",
      icon: "users",
      color: "#008069",
      type: "dm",
      participants: sorted,
      lastMessage: "",
      lastSenderName: "",
      lastMessageTime: "",
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.channels.push(channel);
    await persistToDisk(db);
    return { channel, created: true };
  },

  // --- Messages ---
  async listMessages(channelId: string): Promise<DbMessage[]> {
    const db = getDb();
    const channel = db.channels.find((c) => c.id === channelId);
    const ttlSec = channel?.disappearingSeconds ?? 0;
    const cutoffMs = ttlSec > 0 ? Date.now() - ttlSec * 1000 : 0;

    return db.messages
      .filter((m) => {
        if (m.channelId !== channelId) return false;
        if (cutoffMs > 0) {
          const ts = new Date(m.createdAt).getTime();
          if (!Number.isNaN(ts) && ts < cutoffMs) return false;
        }
        return true;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async setChannelDisappearing(
    channelId: string,
    seconds: number
  ): Promise<DbChannel | null> {
    const db = getDb();
    const channel = db.channels.find((c) => c.id === channelId);
    if (!channel) return null;
    channel.disappearingSeconds = seconds;
    channel.updatedAt = new Date().toISOString();
    await persistToDisk(db);
    return channel;
  },

  async clearChannelMessages(channelId: string): Promise<DbChannel | null> {
    const db = getDb();
    const channel = db.channels.find((c) => c.id === channelId);
    if (!channel) return null;
    db.messages = db.messages.filter((m) => m.channelId !== channelId);
    channel.lastMessage = "";
    channel.lastSenderName = "";
    channel.lastMessageTime = "";
    channel.messageCount = 0;
    channel.updatedAt = new Date().toISOString();
    await persistToDisk(db);
    return channel;
  },

  async toggleBlockUser(
    userId: string,
    targetUserId: string
  ): Promise<{ blocked: boolean; blockedUserIds: string[] } | null> {
    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const current = user.blockedUserIds ?? [];
    let blocked: boolean;
    if (current.includes(targetUserId)) {
      user.blockedUserIds = current.filter((id) => id !== targetUserId);
      blocked = false;
    } else {
      user.blockedUserIds = [...current, targetUserId];
      blocked = true;
    }
    user.updatedAt = new Date().toISOString();
    await persistToDisk(db);
    return { blocked, blockedUserIds: user.blockedUserIds };
  },

  async createReport(input: {
    reporterId: string;
    targetType: "user" | "channel";
    targetId: string;
    targetName: string;
    reason: string;
    details?: string;
  }): Promise<DbReport> {
    const db = getDb();
    const report: DbReport = {
      id: `rpt-${crypto.randomUUID().slice(0, 8)}`,
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      targetName: input.targetName.slice(0, 80),
      reason: input.reason.slice(0, 60),
      details: (input.details ?? "").trim().slice(0, 400),
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    await persistToDisk(db);
    return report;
  },

  async createMessage(input: {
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
    forwarded?: boolean;
    time: string;
  }): Promise<{
    message: DbMessage;
    channel: DbChannel;
    lastMessagePreview: string;
  }> {
    const db = getDb();
    const channel = db.channels.find((c) => c.id === input.channelId);
    if (!channel) {
      throw new Error("Channel not found");
    }

    const now = new Date().toISOString();
    const message: DbMessage = {
      id: `msg-${crypto.randomUUID()}`,
      channelId: input.channelId,
      senderId: input.senderId,
      senderName: input.senderName.trim(),
      userImg: input.userImg || "",
      text: input.encrypted ? "" : input.text,
      img: input.img,
      imgIv: input.imgIv ?? "",
      imgMime: input.imgMime ?? "",
      encrypted: Boolean(input.encrypted),
      alg: input.alg ?? "",
      iv: input.iv ?? "",
      ciphertext: input.ciphertext ?? "",
      keyFingerprint: input.keyFingerprint ?? "",
      replyTo: input.replyTo ?? null,
      forwarded: Boolean(input.forwarded),
      edited: false,
      deleted: false,
      reactions: {},
      time: input.time,
      createdAt: now,
    };
    db.messages.push(message);

    const lastMessagePreview = input.encrypted
      ? input.img
        ? "Encrypted photo"
        : "Encrypted message"
      : input.text || "Photo";
    channel.lastMessage = lastMessagePreview;
    channel.lastMessageEncrypted = Boolean(input.encrypted);
    channel.lastMessageCiphertext = input.encrypted ? input.ciphertext ?? "" : "";
    channel.lastMessageIv = input.encrypted ? input.iv ?? "" : "";
    channel.lastMessageHasImage = Boolean(input.img);
    channel.lastSenderId = message.senderId;
    channel.lastSenderName = message.senderName;
    channel.lastMessageTime = input.time;
    channel.messageCount += 1;
    channel.updatedAt = now;

    await persistToDisk(db);
    return { message, channel, lastMessagePreview };
  },

  async editMessage(input: {
    channelId: string;
    messageId: string;
    senderId: string;
    text?: string;
    encrypted?: boolean;
    alg?: "AES-256-GCM" | "";
    iv?: string;
    ciphertext?: string;
    keyFingerprint?: string;
  }): Promise<DbMessage | null> {
    const db = getDb();
    const message = db.messages.find(
      (m) => m.id === input.messageId && m.channelId === input.channelId
    );
    if (!message || message.deleted || message.senderId !== input.senderId) {
      return null;
    }

    if (input.encrypted) {
      message.text = "";
      message.encrypted = true;
      message.alg = input.alg ?? "AES-256-GCM";
      message.iv = input.iv ?? "";
      message.ciphertext = input.ciphertext ?? "";
      message.keyFingerprint = input.keyFingerprint ?? message.keyFingerprint;
    } else if (input.text !== undefined) {
      message.text = input.text.trim().slice(0, 2000);
    }

    message.edited = true;
    message.editedAt = new Date().toISOString();
    await persistToDisk(db);
    return message;
  },

  async toggleMessageReaction(input: {
    channelId: string;
    messageId: string;
    userId: string;
    emoji: string;
  }): Promise<DbMessage | null> {
    const db = getDb();
    const message = db.messages.find(
      (m) => m.id === input.messageId && m.channelId === input.channelId
    );
    if (!message || message.deleted) return null;

    const reactions: Record<string, string[]> = { ...(message.reactions ?? {}) };
    const existing = reactions[input.emoji] ?? [];
    if (existing.includes(input.userId)) {
      const next = existing.filter((id) => id !== input.userId);
      if (next.length === 0) {
        delete reactions[input.emoji];
      } else {
        reactions[input.emoji] = next;
      }
    } else {
      reactions[input.emoji] = [...existing, input.userId];
    }
    message.reactions = reactions;
    await persistToDisk(db);
    return message;
  },

  async deleteMessage(input: {
    channelId: string;
    messageId: string;
    senderId: string;
  }): Promise<DbMessage | null> {
    const db = getDb();
    const message = db.messages.find(
      (m) => m.id === input.messageId && m.channelId === input.channelId
    );
    if (!message || message.senderId !== input.senderId) {
      return null;
    }

    message.deleted = true;
    message.text = "";
    message.img = "";
    message.imgIv = "";
    message.imgMime = "";
    message.ciphertext = "";
    message.iv = "";
    message.replyTo = null;
    message.reactions = {};
    await persistToDisk(db);
    return message;
  },

  // --- Statuses (24h Stories) ---
  async listActiveStatuses(): Promise<StatusItem[]> {
    const db = getDb();
    const nowMs = Date.now();
    const active = db.statuses.filter(
      (s) => new Date(s.expiresAt).getTime() > nowMs
    );
    if (active.length !== db.statuses.length) {
      db.statuses = active;
      void persistToDisk(db);
    }
    return [...active].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createStatus(input: {
    authorId: string;
    authorName: string;
    authorPhoto: string;
    kind: "text" | "image";
    text: string;
    bgColor: string;
    mediaUrl: string;
  }): Promise<StatusItem> {
    const db = getDb();
    const now = new Date();
    const item: StatusItem = {
      id: `sts-${crypto.randomUUID()}`,
      authorId: input.authorId,
      authorName: input.authorName,
      authorPhoto: input.authorPhoto || "/user.png",
      kind: input.kind,
      text: input.text.trim().slice(0, 280),
      bgColor: input.bgColor || "#00a884",
      mediaUrl: input.mediaUrl,
      viewerIds: [input.authorId],
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + STATUS_TTL_MS).toISOString(),
    };
    db.statuses.unshift(item);
    await persistToDisk(db);
    return item;
  },

  async markStatusViewed(
    statusId: string,
    viewerId: string
  ): Promise<StatusItem | null> {
    const db = getDb();
    const item = db.statuses.find((s) => s.id === statusId);
    if (!item) return null;
    if (!item.viewerIds.includes(viewerId)) {
      item.viewerIds.push(viewerId);
      await persistToDisk(db);
    }
    return item;
  },

  async deleteStatus(statusId: string, authorId: string): Promise<boolean> {
    const db = getDb();
    const idx = db.statuses.findIndex(
      (s) => s.id === statusId && s.authorId === authorId
    );
    if (idx === -1) return false;
    db.statuses.splice(idx, 1);
    await persistToDisk(db);
    return true;
  },

  // --- Reels ---
  async listReels(): Promise<ReelItem[]> {
    return [...getDb().reels].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  },

  async createReel(input: {
    authorId: string;
    authorName: string;
    authorPhoto: string;
    mediaType: "image" | "video";
    mediaUrl: string;
    caption: string;
  }): Promise<ReelItem> {
    const db = getDb();
    const item: ReelItem = {
      id: `reel-${crypto.randomUUID()}`,
      authorId: input.authorId,
      authorName: input.authorName,
      authorPhoto: input.authorPhoto || "/user.png",
      mediaType: input.mediaType,
      mediaUrl: input.mediaUrl,
      caption: input.caption.trim().slice(0, 300),
      likedBy: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    db.reels.unshift(item);
    await persistToDisk(db);
    return item;
  },

  async toggleReelLike(reelId: string, userId: string): Promise<ReelItem | null> {
    const db = getDb();
    const reel = db.reels.find((r) => r.id === reelId);
    if (!reel) return null;
    const idx = reel.likedBy.indexOf(userId);
    if (idx === -1) {
      reel.likedBy.push(userId);
    } else {
      reel.likedBy.splice(idx, 1);
    }
    await persistToDisk(db);
    return reel;
  },

  async addReelComment(
    reelId: string,
    input: {
      authorId: string;
      authorName: string;
      authorPhoto: string;
      text: string;
    }
  ): Promise<ReelItem | null> {
    const db = getDb();
    const reel = db.reels.find((r) => r.id === reelId);
    if (!reel) return null;
    const comment: ReelComment = {
      id: `rcmt-${crypto.randomUUID()}`,
      authorId: input.authorId,
      authorName: input.authorName,
      authorPhoto: input.authorPhoto || "/user.png",
      text: input.text.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    reel.comments.push(comment);
    await persistToDisk(db);
    return reel;
  },

  async deleteReel(reelId: string, authorId: string): Promise<boolean> {
    const db = getDb();
    const idx = db.reels.findIndex(
      (r) => r.id === reelId && r.authorId === authorId
    );
    if (idx === -1) return false;
    db.reels.splice(idx, 1);
    await persistToDisk(db);
    return true;
  },

  // --- Broadcast Channels ---
  async listBroadcastChannels(): Promise<BroadcastChannelItem[]> {
    return [...getDb().broadcastChannels].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  },

  async findBroadcastChannelById(
    id: string
  ): Promise<BroadcastChannelItem | null> {
    return getDb().broadcastChannels.find((c) => c.id === id) ?? null;
  },

  async createBroadcastChannel(input: {
    name: string;
    description?: string;
    color?: string;
    ownerId: string;
    ownerName: string;
  }): Promise<BroadcastChannelItem> {
    const db = getDb();
    const now = new Date().toISOString();
    const channel: BroadcastChannelItem = {
      id: `bc-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim().slice(0, 50),
      description:
        input.description?.trim().slice(0, 200) ||
        "Updates and announcements.",
      color: input.color || "#00a884",
      verified: false,
      ownerId: input.ownerId,
      ownerName: input.ownerName,
      followerIds: [input.ownerId],
      posts: [],
      createdAt: now,
      updatedAt: now,
    };
    db.broadcastChannels.unshift(channel);
    await persistToDisk(db);
    return channel;
  },

  async toggleBroadcastFollow(
    channelId: string,
    userId: string
  ): Promise<BroadcastChannelItem | null> {
    const db = getDb();
    const channel = db.broadcastChannels.find((c) => c.id === channelId);
    if (!channel) return null;
    if (channel.followerIds.includes(userId)) {
      channel.followerIds = channel.followerIds.filter((id) => id !== userId);
    } else {
      channel.followerIds.push(userId);
    }
    await persistToDisk(db);
    return channel;
  },

  async addBroadcastPost(
    channelId: string,
    input: {
      authorId: string;
      authorName: string;
      text: string;
      mediaUrl?: string;
    }
  ): Promise<BroadcastChannelItem | null> {
    const db = getDb();
    const channel = db.broadcastChannels.find((c) => c.id === channelId);
    if (!channel || channel.ownerId !== input.authorId) return null;
    const now = new Date().toISOString();
    const post: BroadcastPost = {
      id: `bcp-${crypto.randomUUID().slice(0, 8)}`,
      authorId: input.authorId,
      authorName: input.authorName,
      text: input.text.trim().slice(0, 1200),
      mediaUrl: input.mediaUrl?.trim() ?? "",
      reactions: {},
      createdAt: now,
    };
    channel.posts.push(post);
    channel.updatedAt = now;
    await persistToDisk(db);
    return channel;
  },

  async toggleBroadcastPostReaction(
    channelId: string,
    postId: string,
    userId: string,
    emoji: string
  ): Promise<BroadcastChannelItem | null> {
    const db = getDb();
    const channel = db.broadcastChannels.find((c) => c.id === channelId);
    if (!channel) return null;
    const post = channel.posts.find((p) => p.id === postId);
    if (!post) return null;

    const reactions: Record<string, string[]> = { ...post.reactions };
    const existing = reactions[emoji] ?? [];
    if (existing.includes(userId)) {
      const next = existing.filter((id) => id !== userId);
      if (next.length === 0) {
        delete reactions[emoji];
      } else {
        reactions[emoji] = next;
      }
    } else {
      reactions[emoji] = [...existing, userId];
    }
    post.reactions = reactions;
    await persistToDisk(db);
    return channel;
  },

  async deleteBroadcastChannel(
    channelId: string,
    ownerId: string
  ): Promise<boolean> {
    const db = getDb();
    const idx = db.broadcastChannels.findIndex(
      (c) => c.id === channelId && c.ownerId === ownerId
    );
    if (idx === -1) return false;
    db.broadcastChannels.splice(idx, 1);
    await persistToDisk(db);
    return true;
  },

  // --- Call Logs ---
  async listCallLogs(forUserId: string): Promise<CallLogItem[]> {
    return getDb()
      .callLogs.filter((log) => {
        if (log.isDm && Array.isArray(log.allowedUserIds)) {
          return log.allowedUserIds.includes(forUserId);
        }
        return true;
      })
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 60);
  },

  async recordCallStart(input: {
    callId: string;
    channelId: string;
    roomName: string;
    mode: CallMode;
    isDm: boolean;
    callerId: string;
    callerName: string;
    callerPhoto: string;
    allowedUserIds?: string[];
  }): Promise<CallLogItem> {
    const db = getDb();
    const existing = db.callLogs.find((l) => l.callId === input.callId);
    if (existing) return existing;
    const item: CallLogItem = {
      id: `clog-${crypto.randomUUID().slice(0, 8)}`,
      callId: input.callId,
      channelId: input.channelId,
      roomName: input.roomName,
      mode: input.mode,
      isDm: input.isDm,
      callerId: input.callerId,
      callerName: input.callerName,
      callerPhoto: input.callerPhoto || "/user.png",
      participantIds: [input.callerId],
      allowedUserIds: input.allowedUserIds,
      status: "active",
      startedAt: new Date().toISOString(),
    };
    db.callLogs.unshift(item);
    if (db.callLogs.length > 200) {
      db.callLogs = db.callLogs.slice(0, 200);
    }
    await persistToDisk(db);
    return item;
  },

  async recordCallJoin(callId: string, userId: string): Promise<void> {
    const db = getDb();
    const log = db.callLogs.find((l) => l.callId === callId);
    if (!log) return;
    if (!log.participantIds.includes(userId)) {
      log.participantIds.push(userId);
      await persistToDisk(db);
    }
  },

  async recordCallEnd(
    callId: string,
    declined = false
  ): Promise<CallLogItem | null> {
    const db = getDb();
    const log = db.callLogs.find((l) => l.callId === callId);
    if (!log) return null;
    if (log.status !== "active") return log;
    log.endedAt = new Date().toISOString();
    log.status = declined
      ? "declined"
      : log.participantIds.length <= 1
        ? "missed"
        : "completed";
    await persistToDisk(db);
    return log;
  },

  async createCallEventMessage(input: {
    channelId: string;
    callerId: string;
    callerName: string;
    callerPhoto: string;
    callId: string;
    mode: CallMode;
    isDm: boolean;
  }): Promise<{
    message: DbMessage;
    channel: DbChannel;
    lastMessagePreview: string;
  } | null> {
    const db = getDb();
    const channel = db.channels.find((c) => c.id === input.channelId);
    if (!channel) return null;

    const existing = db.messages.find((m) => m.callEvent?.callId === input.callId);
    if (existing) {
      return {
        message: existing,
        channel,
        lastMessagePreview: channel.lastMessage,
      };
    }

    const now = new Date();
    const time = formatTimeLabel(now);
    const invitedCount = input.isDm
      ? 1
      : Math.max(1, db.users.filter((u) => u.id !== input.callerId).length);

    const label =
      input.mode === "stream"
        ? "Live stream"
        : input.isDm
          ? input.mode === "video"
            ? "Video call"
            : "Voice call"
          : input.mode === "video"
            ? "Group video call"
            : "Group call";

    const message: DbMessage = {
      id: `msg-${crypto.randomUUID()}`,
      channelId: input.channelId,
      senderId: input.callerId,
      senderName: input.callerName,
      userImg: input.callerPhoto || "/user.png",
      text: label,
      img: "",
      encrypted: false,
      alg: "",
      iv: "",
      ciphertext: "",
      keyFingerprint: "",
      replyTo: null,
      callEvent: {
        callId: input.callId,
        mode: input.mode,
        isDm: input.isDm,
        status: "active",
        invitedCount,
        participantCount: 1,
      },
      forwarded: false,
      edited: false,
      deleted: false,
      reactions: {},
      time,
      createdAt: now.toISOString(),
    };
    db.messages.push(message);
    channel.lastMessage = label;
    channel.lastSenderName = input.callerName;
    channel.lastMessageTime = time;
    channel.messageCount += 1;
    channel.updatedAt = now.toISOString();

    await persistToDisk(db);
    return { message, channel, lastMessagePreview: label };
  },

  async updateCallEventMessage(input: {
    callId: string;
    status?: CallEventMeta["status"];
    participantCount?: number;
    durationSec?: number;
  }): Promise<{
    message: DbMessage;
    lastMessagePreview: string;
    lastMessageTime: string;
  } | null> {
    const db = getDb();
    const message = db.messages.find((m) => m.callEvent?.callId === input.callId);
    if (!message || !message.callEvent) return null;

    if (input.participantCount !== undefined) {
      message.callEvent.participantCount = Math.max(
        message.callEvent.participantCount,
        input.participantCount
      );
    }
    if (input.status) {
      message.callEvent.status = input.status;
    }
    if (input.durationSec !== undefined) {
      message.callEvent.durationSec = input.durationSec;
    }

    const ev = message.callEvent;
    let label = "Call";
    if (ev.status === "missed") {
      label =
        ev.mode === "stream"
          ? "Missed live stream"
          : ev.isDm
            ? ev.mode === "video"
              ? "Missed video call"
              : "Missed voice call"
            : "Missed group call";
    } else if (ev.status === "declined") {
      label = ev.isDm
        ? ev.mode === "video"
          ? "Declined video call"
          : "Declined voice call"
        : "Missed group call";
    } else if (ev.mode === "stream") {
      label = ev.status === "active" ? "Live stream" : "Live stream ended";
    } else {
      label = ev.isDm
        ? ev.mode === "video"
          ? "Video call"
          : "Voice call"
        : "Group call";
    }

    message.text = label;
    const channel = db.channels.find((c) => c.id === message.channelId);
    if (channel) {
      channel.lastMessage = label;
      channel.updatedAt = new Date().toISOString();
    }

    await persistToDisk(db);
    return {
      message,
      lastMessagePreview: label,
      lastMessageTime: message.time,
    };
  },

  async clearCallLogsForUser(userId: string): Promise<void> {
    const db = getDb();
    db.callLogs = db.callLogs.filter((log) => {
      if (log.isDm && Array.isArray(log.allowedUserIds)) {
        return !log.allowedUserIds.includes(userId);
      }
      return log.callerId !== userId;
    });
    await persistToDisk(db);
  },

  // --- Call Signals (cross-instance relay) ---
  async pushCallSignal(
    signal: CallSignalPayload,
    allowedUserIds?: string[]
  ): Promise<DbCallSignal> {
    const now = Date.now();
    const record: DbCallSignal = {
      ...signal,
      id: signal.id || `sig-${crypto.randomUUID()}`,
      createdAt: signal.createdAt || new Date(now).toISOString(),
      allowedUserIds,
      expiresAt: new Date(now + CALL_SIGNAL_TTL_MS).toISOString(),
    };
    memoryCallSignals.push(record);
    // Prune expired signals in-place.
    const cutoff = new Date(now).toISOString();
    while (memoryCallSignals.length > 0 && memoryCallSignals[0]!.expiresAt < cutoff) {
      memoryCallSignals.shift();
    }
    if (memoryCallSignals.length > 500) {
      memoryCallSignals.splice(0, memoryCallSignals.length - 500);
    }
    return record;
  },

  async listCallSignalsSince(input: {
    userId: string;
    sinceIso: string;
  }): Promise<DbCallSignal[]> {
    return memoryCallSignals.filter((sig) => {
      if (sig.createdAt <= input.sinceIso) return false;
      if (sig.fromUserId === input.userId) return false;
      if (sig.targetUserId && sig.targetUserId !== input.userId) return false;
      if (
        sig.allowedUserIds &&
        sig.allowedUserIds.length > 0 &&
        !sig.allowedUserIds.includes(input.userId)
      ) {
        return false;
      }
      return true;
    });
  },

  // --- Contact ---
  async createContactSubmission(input: {
    userId: string;
    displayName: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<DbContactSubmission> {
    const db = getDb();
    const submission: DbContactSubmission = {
      id: `cnt-${crypto.randomUUID()}`,
      userId: input.userId,
      displayName: input.displayName,
      email: input.email,
      subject: input.subject,
      message: input.message,
      createdAt: new Date().toISOString(),
    };
    db.contacts.push(submission);
    await persistToDisk(db);
    return submission;
  },
};

export const localDb: typeof fileLocalDb = new Proxy(fileLocalDb, {
  get(target, prop, receiver) {
    if (isMongoConfigured() && prop in mongoStore) {
      return mongoStore[prop as keyof typeof mongoStore];
    }
    return Reflect.get(target, prop, receiver);
  },
});
