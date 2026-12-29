import { describe, expect, it } from "vitest";
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
} from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";

describe("auth utilities", () => {
  it("hashes and verifies passwords with timing-safe scrypt", () => {
    const hash = hashPassword("StrongPass!123");
    expect(hash).toContain(":");
    expect(verifyPassword("StrongPass!123", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);
    expect(verifyPassword("StrongPass!123", "malformed")).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await createSessionToken({
      sub: "usr-test-1",
      email: "user@example.com",
    });
    const payload = await verifySessionToken(token);
    expect(payload).toEqual({ sub: "usr-test-1", email: "user@example.com" });
    expect(await verifySessionToken("invalid.token.here")).toBeNull();
  });
});

describe("eventBus call privacy & presence", () => {
  it("keeps 1:1 DM calls strictly private to allowed participants", () => {
    const callId = `test-dm-call-${Date.now()}`;
    eventBus.handleCallSignal(
      {
        type: "invite",
        callId,
        channelId: "dm-usr-a-usr-b",
        roomName: "Direct call",
        mode: "video",
        isDm: true,
        fromUserId: "usr-a",
        fromUserName: "Alice",
        fromUserPhoto: "",
        targetUserId: "usr-b",
      },
      ["usr-a", "usr-b"]
    );

    expect(eventBus.getActiveCalls("usr-a").some((c) => c.callId === callId)).toBe(
      true
    );
    expect(eventBus.getActiveCalls("usr-b").some((c) => c.callId === callId)).toBe(
      true
    );
    expect(
      eventBus.getActiveCalls("usr-intruder").some((c) => c.callId === callId)
    ).toBe(false);

    // Cleanup call state
    eventBus.handleCallSignal({
      type: "leave",
      callId,
      channelId: "dm-usr-a-usr-b",
      fromUserId: "usr-a",
      fromUserName: "Alice",
      fromUserPhoto: "",
    });
    expect(eventBus.getActiveCalls("usr-a").some((c) => c.callId === callId)).toBe(
      false
    );
  });

  it("tracks multi-tab user presence accurately", () => {
    const uid = `usr-pres-${Date.now()}`;
    const off1 = eventBus.registerUserConnection(uid);
    const off2 = eventBus.registerUserConnection(uid);
    expect(eventBus.getPresenceSnapshot().onlineUserIds).toContain(uid);

    off1();
    expect(eventBus.getPresenceSnapshot().onlineUserIds).toContain(uid);

    off2();
    expect(eventBus.getPresenceSnapshot().onlineUserIds).not.toContain(uid);
  });
});
