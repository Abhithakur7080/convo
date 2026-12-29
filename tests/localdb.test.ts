import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const tempDir = mkdtempSync(path.join(os.tmpdir(), "convo-vitest-"));
process.env.DATA_DIR = tempDir;
delete process.env.MONGODB_URI;

describe("localDb JSON store", () => {
  let localDb: (typeof import("@/lib/localdb"))["localDb"];

  beforeAll(async () => {
    vi.resetModules();
    ({ localDb } = await import("@/lib/localdb"));
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("starts with zero dummy users and 4 default group channels", async () => {
    const users = await localDb.listUsers();
    const channels = await localDb.listChannels();
    expect(users).toHaveLength(0);
    expect(channels.map((c) => c.id).sort()).toEqual([
      "announcements",
      "general",
      "random",
      "tech",
    ]);
  });

  it("creates users, DMs, messages, edits, reactions, and soft-deletes cleanly", async () => {
    const alice = await localDb.createUser({
      displayName: "Alice",
      email: "alice@example.com",
      passwordHash: "salt:hash",
    });
    const bob = await localDb.createUser({
      displayName: "Bob",
      email: "bob@example.com",
      passwordHash: "salt:hash",
    });

    const { channel: dm, created } = await localDb.getOrCreateDirectChannel(
      alice,
      bob
    );
    expect(created).toBe(true);
    expect(dm.type).toBe("dm");

    const { message } = await localDb.createMessage({
      channelId: dm.id,
      senderId: alice.id,
      senderName: alice.displayName,
      userImg: alice.photoURL,
      text: "",
      img: "",
      encrypted: true,
      alg: "AES-256-GCM",
      iv: "iv-1",
      ciphertext: "cipher-1",
      time: "10:00 AM",
    });
    expect(message.encrypted).toBe(true);
    expect(message.text).toBe("");

    // Non-author cannot edit or delete
    expect(
      await localDb.editMessage({
        channelId: dm.id,
        messageId: message.id,
        senderId: bob.id,
        encrypted: true,
        iv: "iv-bad",
        ciphertext: "cipher-bad",
      })
    ).toBeNull();
    expect(
      await localDb.deleteMessage({
        channelId: dm.id,
        messageId: message.id,
        senderId: bob.id,
      })
    ).toBeNull();

    // Author edits
    const edited = await localDb.editMessage({
      channelId: dm.id,
      messageId: message.id,
      senderId: alice.id,
      encrypted: true,
      iv: "iv-2",
      ciphertext: "cipher-2",
    });
    expect(edited?.edited).toBe(true);
    expect(edited?.ciphertext).toBe("cipher-2");

    // Reaction add & toggle off
    const reacted = await localDb.toggleMessageReaction({
      channelId: dm.id,
      messageId: message.id,
      userId: bob.id,
      emoji: "👍",
    });
    expect(reacted?.reactions?.["👍"]).toEqual([bob.id]);

    const unreacted = await localDb.toggleMessageReaction({
      channelId: dm.id,
      messageId: message.id,
      userId: bob.id,
      emoji: "👍",
    });
    expect(unreacted?.reactions?.["👍"]).toBeUndefined();

    // Soft delete clears sensitive payload
    const deleted = await localDb.deleteMessage({
      channelId: dm.id,
      messageId: message.id,
      senderId: alice.id,
    });
    expect(deleted?.deleted).toBe(true);
    expect(deleted?.ciphertext).toBe("");
    expect(deleted?.iv).toBe("");
  });
});
