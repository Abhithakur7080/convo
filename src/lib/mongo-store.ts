import crypto from "node:crypto";
import type { Filter } from "mongodb";
import { getMongoDb } from "@/lib/mongodb";
import type {
  DbCallSignal,
  DbChannel,
  DbContactSubmission,
  DbMessage,
  DbReport,
  DbUser,
} from "@/lib/localdb";
import type {
  BroadcastChannelItem,
  BroadcastPost,
  CallEventMeta,
  CallLogItem,
  CallMode,
  CallSignalPayload,
  ForumChannel,
  MessageReplyPreview,
  ReelComment,
  ReelItem,
  StatusItem,
} from "@/types";

const NO_ID = { projection: { _id: 0 } } as const;
const STATUS_TTL_MS = 24 * 60 * 60 * 1000;

function formatTime(date: Date = new Date()): string {
  let hour = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minutes < 10 ? `0${minutes}` : minutes} ${ampm}`;
}

function slugifyChannelId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `room-${crypto.randomUUID().slice(0, 6)}`;
}

function stripId<T>(doc: T | null): T | null {
  if (!doc || typeof doc !== "object") return doc;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

export const mongoStore = {
  // --- Users ---
  async findUserById(id: string): Promise<DbUser | null> {
    const db = await getMongoDb();
    return db.collection<DbUser>("users").findOne({ id }, NO_ID);
  },

  async findUserByEmail(email: string): Promise<DbUser | null> {
    const db = await getMongoDb();
    const normalized = email.trim().toLowerCase();
    return db.collection<DbUser>("users").findOne({ email: normalized }, NO_ID);
  },

  async listUsers(query?: string): Promise<DbUser[]> {
    const db = await getMongoDb();
    const q = query?.trim();
    const filter = q
      ? { displayName: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
      : {};
    return db
      .collection<DbUser>("users")
      .find(filter, NO_ID)
      .sort({ displayName: 1 })
      .toArray();
  },

  async createUser(input: {
    displayName: string;
    email: string;
    passwordHash: string;
    photoURL?: string;
    about?: string;
  }): Promise<DbUser> {
    const db = await getMongoDb();
    const now = new Date().toISOString();
    const user: DbUser = {
      id: `usr-${crypto.randomUUID()}`,
      displayName: input.displayName.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      photoURL: input.photoURL || "/user.png",
      about: input.about || "Hey there! I am using Convo.",
      blockedUserIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await db.collection<DbUser>("users").insertOne({ ...user });
    return user;
  },

  async updateUser(
    id: string,
    patch: { displayName?: string; photoURL?: string; about?: string }
  ): Promise<DbUser | null> {
    const db = await getMongoDb();
    const $set: Partial<DbUser> = { updatedAt: new Date().toISOString() };
    if (patch.displayName !== undefined && patch.displayName.trim()) {
      $set.displayName = patch.displayName.trim().slice(0, 32);
    }
    if (patch.photoURL !== undefined && patch.photoURL.trim()) {
      $set.photoURL = patch.photoURL.trim();
    }
    if (patch.about !== undefined) {
      $set.about = patch.about.trim().slice(0, 120);
    }
    const res = await db
      .collection<DbUser>("users")
      .findOneAndUpdate({ id }, { $set }, { returnDocument: "after", projection: { _id: 0 } });
    return stripId(res);
  },

  async touchLastSeen(id: string): Promise<string> {
    const db = await getMongoDb();
    const now = new Date().toISOString();
    await db.collection<DbUser>("users").updateOne({ id }, { $set: { lastSeenAt: now } });
    return now;
  },

  async getLastSeenMap(): Promise<Record<string, string>> {
    const db = await getMongoDb();
    const docs = await db
      .collection<DbUser>("users")
      .find({}, { projection: { _id: 0, id: 1, lastSeenAt: 1, updatedAt: 1 } })
      .toArray();
    const map: Record<string, string> = {};
    for (const u of docs) {
      map[u.id] = u.lastSeenAt ?? u.updatedAt;
    }
    return map;
  },

  // --- Channels / Groups / DMs ---
  async listChannels(forUserId?: string): Promise<DbChannel[]> {
    const db = await getMongoDb();
    const filter: Filter<DbChannel> = forUserId
      ? {
          $or: [
            { type: { $ne: "dm" } },
            { participants: forUserId },
          ],
        }
      : { type: { $ne: "dm" } };
    return db.collection<DbChannel>("channels").find(filter, NO_ID).toArray();
  },

  async findChannelById(channelId: string): Promise<DbChannel | null> {
    const db = await getMongoDb();
    return db.collection<DbChannel>("channels").findOne({ id: channelId }, NO_ID);
  },

  async createChannel(input: {
    name: string;
    description?: string;
    icon?: ForumChannel["icon"];
    color?: string;
  }): Promise<DbChannel> {
    const db = await getMongoDb();
    const col = db.collection<DbChannel>("channels");
    const baseId = slugifyChannelId(input.name);
    let id = baseId;
    let suffix = 2;
    while (await col.countDocuments({ id }, { limit: 1 })) {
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
      disappearingSeconds: 0,
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne({ ...channel });
    return channel;
  },

  async getOrCreateDirectChannel(
    userA: DbUser,
    userB: DbUser
  ): Promise<{ channel: DbChannel; created: boolean }> {
    const db = await getMongoDb();
    const col = db.collection<DbChannel>("channels");
    const sorted = [userA.id, userB.id].sort();
    const dmId = `dm-${sorted[0]}-${sorted[1]}`;
    const existing = await col.findOne({ id: dmId }, NO_ID);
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
      disappearingSeconds: 0,
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne({ ...channel });
    return { channel, created: true };
  },

  // --- Messages ---
  async listMessages(channelId: string): Promise<DbMessage[]> {
    const db = await getMongoDb();
    const channel = await db
      .collection<DbChannel>("channels")
      .findOne({ id: channelId }, NO_ID);
    const ttlSec = channel?.disappearingSeconds ?? 0;
    const filter: Record<string, unknown> = { channelId };
    if (ttlSec > 0) {
      filter.createdAt = { $gte: new Date(Date.now() - ttlSec * 1000).toISOString() };
    }
    return db
      .collection<DbMessage>("messages")
      .find(filter, NO_ID)
      .sort({ createdAt: 1 })
      .toArray();
  },

  async setChannelDisappearing(
    channelId: string,
    seconds: number
  ): Promise<DbChannel | null> {
    const db = await getMongoDb();
    const res = await db
      .collection<DbChannel>("channels")
      .findOneAndUpdate(
        { id: channelId },
        { $set: { disappearingSeconds: seconds, updatedAt: new Date().toISOString() } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async clearChannelMessages(channelId: string): Promise<DbChannel | null> {
    const db = await getMongoDb();
    await db.collection<DbMessage>("messages").deleteMany({ channelId });
    const res = await db
      .collection<DbChannel>("channels")
      .findOneAndUpdate(
        { id: channelId },
        {
          $set: {
            lastMessage: "",
            lastMessageEncrypted: false,
            lastMessageCiphertext: "",
            lastMessageIv: "",
            lastMessageHasImage: false,
            lastSenderId: "",
            lastSenderName: "",
            lastMessageTime: "",
            messageCount: 0,
            updatedAt: new Date().toISOString(),
          },
        },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async toggleBlockUser(
    userId: string,
    targetUserId: string
  ): Promise<{ blocked: boolean; blockedUserIds: string[] } | null> {
    const db = await getMongoDb();
    const col = db.collection<DbUser>("users");
    const user = await col.findOne({ id: userId }, NO_ID);
    if (!user) return null;
    const current = user.blockedUserIds ?? [];
    const blocked = !current.includes(targetUserId);
    const blockedUserIds = blocked
      ? [...current, targetUserId]
      : current.filter((id) => id !== targetUserId);
    await col.updateOne(
      { id: userId },
      { $set: { blockedUserIds, updatedAt: new Date().toISOString() } }
    );
    return { blocked, blockedUserIds };
  },

  async createReport(input: {
    reporterId: string;
    targetType: "user" | "channel";
    targetId: string;
    targetName: string;
    reason: string;
    details?: string;
  }): Promise<DbReport> {
    const db = await getMongoDb();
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
    await db.collection<DbReport>("reports").insertOne({ ...report });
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
    const db = await getMongoDb();
    const existingChannel = await db
      .collection<DbChannel>("channels")
      .findOne({ id: input.channelId }, NO_ID);
    if (!existingChannel) {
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
    await db.collection<DbMessage>("messages").insertOne({ ...message });

    const lastMessagePreview = input.encrypted
      ? input.img
        ? "Encrypted photo"
        : "Encrypted message"
      : input.text || "Photo";

    const updated = await db
      .collection<DbChannel>("channels")
      .findOneAndUpdate(
        { id: input.channelId },
        {
          $set: {
            lastMessage: lastMessagePreview,
            lastMessageEncrypted: Boolean(input.encrypted),
            lastMessageCiphertext: input.encrypted ? input.ciphertext ?? "" : "",
            lastMessageIv: input.encrypted ? input.iv ?? "" : "",
            lastMessageHasImage: Boolean(input.img),
            lastSenderId: message.senderId,
            lastSenderName: message.senderName,
            lastMessageTime: input.time,
            updatedAt: now,
          },
          $inc: { messageCount: 1 },
        },
        { returnDocument: "after", projection: { _id: 0 } }
      );

    return {
      message,
      channel: stripId(updated) ?? {
        ...existingChannel,
        lastMessage: lastMessagePreview,
        lastMessageEncrypted: Boolean(input.encrypted),
        lastMessageCiphertext: input.encrypted ? input.ciphertext ?? "" : "",
        lastMessageIv: input.encrypted ? input.iv ?? "" : "",
        lastMessageHasImage: Boolean(input.img),
        lastSenderId: message.senderId,
        lastSenderName: message.senderName,
        lastMessageTime: input.time,
        messageCount: existingChannel.messageCount + 1,
        updatedAt: now,
      },
      lastMessagePreview,
    };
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
    const db = await getMongoDb();
    const $set: Partial<DbMessage> = {
      edited: true,
      editedAt: new Date().toISOString(),
    };
    if (input.encrypted) {
      $set.text = "";
      $set.encrypted = true;
      $set.alg = input.alg ?? "AES-256-GCM";
      $set.iv = input.iv ?? "";
      $set.ciphertext = input.ciphertext ?? "";
      if (input.keyFingerprint) $set.keyFingerprint = input.keyFingerprint;
    } else if (input.text !== undefined) {
      $set.text = input.text.trim().slice(0, 2000);
    }

    const res = await db
      .collection<DbMessage>("messages")
      .findOneAndUpdate(
        {
          id: input.messageId,
          channelId: input.channelId,
          senderId: input.senderId,
          deleted: { $ne: true },
        },
        { $set },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async toggleMessageReaction(input: {
    channelId: string;
    messageId: string;
    userId: string;
    emoji: string;
  }): Promise<DbMessage | null> {
    const db = await getMongoDb();
    const col = db.collection<DbMessage>("messages");
    const message = await col.findOne(
      { id: input.messageId, channelId: input.channelId, deleted: { $ne: true } },
      NO_ID
    );
    if (!message) return null;

    const reactions: Record<string, string[]> = { ...(message.reactions ?? {}) };
    const existing = reactions[input.emoji] ?? [];
    if (existing.includes(input.userId)) {
      const next = existing.filter((id) => id !== input.userId);
      if (next.length === 0) delete reactions[input.emoji];
      else reactions[input.emoji] = next;
    } else {
      reactions[input.emoji] = [...existing, input.userId];
    }

    const res = await col.findOneAndUpdate(
      { id: input.messageId, channelId: input.channelId },
      { $set: { reactions } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    return stripId(res);
  },

  async deleteMessage(input: {
    channelId: string;
    messageId: string;
    senderId: string;
  }): Promise<DbMessage | null> {
    const db = await getMongoDb();
    const res = await db
      .collection<DbMessage>("messages")
      .findOneAndUpdate(
        {
          id: input.messageId,
          channelId: input.channelId,
          senderId: input.senderId,
        },
        {
          $set: {
            deleted: true,
            text: "",
            img: "",
            imgIv: "",
            imgMime: "",
            ciphertext: "",
            iv: "",
            replyTo: null,
            reactions: {},
          },
        },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  // --- Statuses (24h Stories) ---
  async listActiveStatuses(): Promise<StatusItem[]> {
    const db = await getMongoDb();
    const nowIso = new Date().toISOString();
    const col = db.collection<StatusItem>("statuses");
    await col.deleteMany({ expiresAt: { $lte: nowIso } });
    return col.find({}, NO_ID).sort({ createdAt: -1 }).toArray();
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
    const db = await getMongoDb();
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
    await db.collection<StatusItem>("statuses").insertOne({ ...item });
    return item;
  },

  async markStatusViewed(
    statusId: string,
    viewerId: string
  ): Promise<StatusItem | null> {
    const db = await getMongoDb();
    const res = await db
      .collection<StatusItem>("statuses")
      .findOneAndUpdate(
        { id: statusId },
        { $addToSet: { viewerIds: viewerId } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async deleteStatus(statusId: string, authorId: string): Promise<boolean> {
    const db = await getMongoDb();
    const res = await db
      .collection<StatusItem>("statuses")
      .deleteOne({ id: statusId, authorId });
    return res.deletedCount > 0;
  },

  // --- Reels ---
  async listReels(): Promise<ReelItem[]> {
    const db = await getMongoDb();
    return db
      .collection<ReelItem>("reels")
      .find({}, NO_ID)
      .sort({ createdAt: -1 })
      .toArray();
  },

  async createReel(input: {
    authorId: string;
    authorName: string;
    authorPhoto: string;
    mediaType: "image" | "video";
    mediaUrl: string;
    caption: string;
  }): Promise<ReelItem> {
    const db = await getMongoDb();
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
    await db.collection<ReelItem>("reels").insertOne({ ...item });
    return item;
  },

  async toggleReelLike(reelId: string, userId: string): Promise<ReelItem | null> {
    const db = await getMongoDb();
    const col = db.collection<ReelItem>("reels");
    const reel = await col.findOne({ id: reelId }, NO_ID);
    if (!reel) return null;
    const liked = reel.likedBy.includes(userId);
    const res = await col.findOneAndUpdate(
      { id: reelId },
      liked ? { $pull: { likedBy: userId } } : { $addToSet: { likedBy: userId } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    return stripId(res);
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
    const db = await getMongoDb();
    const comment: ReelComment = {
      id: `rcmt-${crypto.randomUUID()}`,
      authorId: input.authorId,
      authorName: input.authorName,
      authorPhoto: input.authorPhoto || "/user.png",
      text: input.text.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    const res = await db
      .collection<ReelItem>("reels")
      .findOneAndUpdate(
        { id: reelId },
        { $push: { comments: comment } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async deleteReel(reelId: string, authorId: string): Promise<boolean> {
    const db = await getMongoDb();
    const res = await db
      .collection<ReelItem>("reels")
      .deleteOne({ id: reelId, authorId });
    return res.deletedCount > 0;
  },

  // --- Broadcast Channels ---
  async listBroadcastChannels(): Promise<BroadcastChannelItem[]> {
    const db = await getMongoDb();
    return db
      .collection<BroadcastChannelItem>("broadcast_channels")
      .find({}, NO_ID)
      .sort({ updatedAt: -1 })
      .toArray();
  },

  async findBroadcastChannelById(
    id: string
  ): Promise<BroadcastChannelItem | null> {
    const db = await getMongoDb();
    return db
      .collection<BroadcastChannelItem>("broadcast_channels")
      .findOne({ id }, NO_ID);
  },

  async createBroadcastChannel(input: {
    name: string;
    description?: string;
    color?: string;
    ownerId: string;
    ownerName: string;
  }): Promise<BroadcastChannelItem> {
    const db = await getMongoDb();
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
    await db
      .collection<BroadcastChannelItem>("broadcast_channels")
      .insertOne({ ...channel });
    return channel;
  },

  async toggleBroadcastFollow(
    channelId: string,
    userId: string
  ): Promise<BroadcastChannelItem | null> {
    const db = await getMongoDb();
    const col = db.collection<BroadcastChannelItem>("broadcast_channels");
    const channel = await col.findOne({ id: channelId }, NO_ID);
    if (!channel) return null;
    const isFollowing = channel.followerIds.includes(userId);
    const res = await col.findOneAndUpdate(
      { id: channelId },
      isFollowing
        ? { $pull: { followerIds: userId } }
        : { $addToSet: { followerIds: userId } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    return stripId(res);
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
    const db = await getMongoDb();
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
    const res = await db
      .collection<BroadcastChannelItem>("broadcast_channels")
      .findOneAndUpdate(
        { id: channelId, ownerId: input.authorId },
        { $push: { posts: post }, $set: { updatedAt: now } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return stripId(res);
  },

  async toggleBroadcastPostReaction(
    channelId: string,
    postId: string,
    userId: string,
    emoji: string
  ): Promise<BroadcastChannelItem | null> {
    const db = await getMongoDb();
    const col = db.collection<BroadcastChannelItem>("broadcast_channels");
    const channel = await col.findOne({ id: channelId }, NO_ID);
    if (!channel) return null;
    const post = channel.posts.find((p) => p.id === postId);
    if (!post) return null;

    const reactions: Record<string, string[]> = { ...post.reactions };
    const existing = reactions[emoji] ?? [];
    if (existing.includes(userId)) {
      const next = existing.filter((id) => id !== userId);
      if (next.length === 0) delete reactions[emoji];
      else reactions[emoji] = next;
    } else {
      reactions[emoji] = [...existing, userId];
    }

    const res = await col.findOneAndUpdate(
      { id: channelId, "posts.id": postId },
      { $set: { "posts.$.reactions": reactions } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    return stripId(res);
  },

  async deleteBroadcastChannel(
    channelId: string,
    ownerId: string
  ): Promise<boolean> {
    const db = await getMongoDb();
    const res = await db
      .collection<BroadcastChannelItem>("broadcast_channels")
      .deleteOne({ id: channelId, ownerId });
    return res.deletedCount > 0;
  },

  // --- Call Logs ---
  async listCallLogs(forUserId: string): Promise<CallLogItem[]> {
    const db = await getMongoDb();
    return db
      .collection<CallLogItem>("call_logs")
      .find(
        {
          $or: [
            { isDm: { $ne: true } },
            { allowedUserIds: forUserId },
          ],
        },
        NO_ID
      )
      .sort({ startedAt: -1 })
      .limit(60)
      .toArray();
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
    const db = await getMongoDb();
    const col = db.collection<CallLogItem>("call_logs");
    const existing = await col.findOne({ callId: input.callId }, NO_ID);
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
    await col.insertOne({ ...item });
    return item;
  },

  async recordCallJoin(callId: string, userId: string): Promise<void> {
    const db = await getMongoDb();
    await db
      .collection<CallLogItem>("call_logs")
      .updateOne({ callId }, { $addToSet: { participantIds: userId } });
  },

  async recordCallEnd(
    callId: string,
    declined = false
  ): Promise<CallLogItem | null> {
    const db = await getMongoDb();
    const col = db.collection<CallLogItem>("call_logs");
    const log = await col.findOne({ callId }, NO_ID);
    if (!log) return null;
    if (log.status !== "active") return log;

    const status = declined
      ? "declined"
      : log.participantIds.length <= 1
        ? "missed"
        : "completed";
    const endedAt = new Date().toISOString();
    const res = await col.findOneAndUpdate(
      { callId },
      { $set: { status, endedAt } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    return stripId(res);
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
    const db = await getMongoDb();
    const channel = await db
      .collection<DbChannel>("channels")
      .findOne({ id: input.channelId }, NO_ID);
    if (!channel) return null;

    const existing = await db
      .collection<DbMessage>("messages")
      .findOne({ "callEvent.callId": input.callId }, NO_ID);
    if (existing) {
      return {
        message: existing,
        channel,
        lastMessagePreview: channel.lastMessage,
      };
    }

    const now = new Date();
    const time = formatTime(now);
    const otherUsers = await db
      .collection<DbUser>("users")
      .countDocuments({ id: { $ne: input.callerId } });
    const invitedCount = input.isDm ? 1 : Math.max(1, otherUsers);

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

    await db.collection<DbMessage>("messages").insertOne({ ...message });
    const updatedChannel = await db
      .collection<DbChannel>("channels")
      .findOneAndUpdate(
        { id: input.channelId },
        {
          $set: {
            lastMessage: label,
            lastSenderName: input.callerName,
            lastMessageTime: time,
            updatedAt: now.toISOString(),
          },
          $inc: { messageCount: 1 },
        },
        { returnDocument: "after", projection: { _id: 0 } }
      );

    return {
      message,
      channel: stripId(updatedChannel) ?? {
        ...channel,
        lastMessage: label,
        lastSenderName: input.callerName,
        lastMessageTime: time,
        messageCount: channel.messageCount + 1,
        updatedAt: now.toISOString(),
      },
      lastMessagePreview: label,
    };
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
    const db = await getMongoDb();
    const col = db.collection<DbMessage>("messages");
    const message = await col.findOne(
      { "callEvent.callId": input.callId },
      NO_ID
    );
    if (!message || !message.callEvent) return null;

    const ev: CallEventMeta = { ...message.callEvent };
    if (input.participantCount !== undefined) {
      ev.participantCount = Math.max(ev.participantCount, input.participantCount);
    }
    if (input.status) ev.status = input.status;
    if (input.durationSec !== undefined) ev.durationSec = input.durationSec;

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

    const updated = await col.findOneAndUpdate(
      { id: message.id },
      { $set: { callEvent: ev, text: label } },
      { returnDocument: "after", projection: { _id: 0 } }
    );
    await db
      .collection<DbChannel>("channels")
      .updateOne(
        { id: message.channelId },
        { $set: { lastMessage: label, updatedAt: new Date().toISOString() } }
      );

    const finalMsg = stripId(updated) ?? { ...message, callEvent: ev, text: label };
    return {
      message: finalMsg,
      lastMessagePreview: label,
      lastMessageTime: finalMsg.time,
    };
  },

  async clearCallLogsForUser(userId: string): Promise<void> {
    const db = await getMongoDb();
    await db.collection<CallLogItem>("call_logs").deleteMany({
      $or: [
        { isDm: true, allowedUserIds: userId },
        { isDm: { $ne: true }, callerId: userId },
      ],
    });
  },

  // --- Call Signals (cross-instance relay) ---
  async pushCallSignal(
    signal: CallSignalPayload,
    allowedUserIds?: string[]
  ): Promise<DbCallSignal> {
    const db = await getMongoDb();
    const now = Date.now();
    const record: DbCallSignal = {
      ...signal,
      id: signal.id || `sig-${crypto.randomUUID()}`,
      createdAt: signal.createdAt || new Date(now).toISOString(),
      allowedUserIds,
      expiresAt: new Date(now + 2 * 60 * 1000).toISOString(),
    };
    const col = db.collection<DbCallSignal>("call_signals");
    await col.insertOne({ ...record });
    // Opportunistically clean up stale signals (~10% of writes) to avoid extra load on ICE bursts.
    if (Math.random() < 0.1) {
      void col
        .deleteMany({ expiresAt: { $lt: new Date(now).toISOString() } })
        .catch(() => {});
    }
    return record;
  },

  async listCallSignalsSince(input: {
    userId: string;
    sinceIso: string;
  }): Promise<DbCallSignal[]> {
    const db = await getMongoDb();
    const col = db.collection<DbCallSignal>("call_signals");
    const docs = await col
      .find(
        {
          createdAt: { $gt: input.sinceIso },
          fromUserId: { $ne: input.userId },
          $or: [
            { targetUserId: { $exists: false } },
            { targetUserId: "" },
            { targetUserId: input.userId },
          ],
        },
        NO_ID
      )
      .sort({ createdAt: 1 })
      .limit(100)
      .toArray();

    return docs.filter((sig) => {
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
    const db = await getMongoDb();
    const submission: DbContactSubmission = {
      id: `cnt-${crypto.randomUUID()}`,
      userId: input.userId,
      displayName: input.displayName,
      email: input.email,
      subject: input.subject,
      message: input.message,
      createdAt: new Date().toISOString(),
    };
    await db.collection<DbContactSubmission>("contacts").insertOne({ ...submission });
    return submission;
  },
};
