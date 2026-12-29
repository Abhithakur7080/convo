import { MongoClient, type Db } from "mongodb";

export function getMongoUri(): string {
  const raw = process.env.MONGODB_URI?.trim() ?? "";
  return raw.replace(/^['"]|['"]$/g, "");
}

export function getMongoDbName(): string {
  return process.env.MONGODB_DB?.trim() || "convo";
}

export function isMongoConfigured(): boolean {
  return getMongoUri().length > 0;
}

declare global {
  var __convoMongoClientPromise: Promise<MongoClient> | undefined;
  var __convoMongoInitPromise: Promise<void> | undefined;
}

async function getClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!globalThis.__convoMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis.__convoMongoClientPromise = client.connect().catch((err) => {
      globalThis.__convoMongoClientPromise = undefined;
      throw err;
    });
  }

  return globalThis.__convoMongoClientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(getMongoDbName());

  if (!globalThis.__convoMongoInitPromise) {
    globalThis.__convoMongoInitPromise = initializeCollections(db).catch(
      (err) => {
        globalThis.__convoMongoInitPromise = undefined;
        throw err;
      }
    );
  }
  await globalThis.__convoMongoInitPromise;
  return db;
}

async function initializeCollections(db: Db): Promise<void> {
  await Promise.all([
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("channels").createIndex({ id: 1 }, { unique: true }),
    db.collection("messages").createIndex({ id: 1 }, { unique: true }),
    db.collection("messages").createIndex({ channelId: 1, createdAt: 1 }),
    db.collection("messages").createIndex({ "callEvent.callId": 1 }),
    db.collection("statuses").createIndex({ id: 1 }, { unique: true }),
    db.collection("statuses").createIndex({ expiresAt: 1 }),
    db.collection("reels").createIndex({ id: 1 }, { unique: true }),
    db
      .collection("broadcast_channels")
      .createIndex({ id: 1 }, { unique: true }),
    db.collection("call_logs").createIndex({ callId: 1 }, { unique: true }),
    db.collection("call_logs").createIndex({ startedAt: -1 }),
    db.collection("reports").createIndex({ id: 1 }, { unique: true }),
    db.collection("contacts").createIndex({ id: 1 }, { unique: true }),
  ]);

  const groupCount = await db
    .collection("channels")
    .countDocuments({ type: { $ne: "dm" } });

  if (groupCount === 0) {
    const now = new Date().toISOString();
    await db.collection("channels").insertMany([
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
        disappearingSeconds: 0,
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
        disappearingSeconds: 0,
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
        disappearingSeconds: 0,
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
        disappearingSeconds: 0,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  }
}
