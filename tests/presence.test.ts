import { describe, expect, it } from "vitest";
import { formatLastSeen } from "@/lib/presence-utils";

describe("formatLastSeen", () => {
  it("returns online when user is online", () => {
    expect(formatLastSeen(new Date().toISOString(), true)).toBe("online");
  });

  it("returns fallback when timestamp is missing or invalid", () => {
    expect(formatLastSeen(undefined, false)).toBe("last seen recently");
    expect(formatLastSeen("not-a-date", false)).toBe("last seen recently");
  });

  it("returns just now for timestamps under 60 seconds ago", () => {
    const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString();
    expect(formatLastSeen(thirtySecondsAgo, false)).toBe("last seen just now");
  });

  it("returns today for earlier timestamps on the same day", () => {
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    if (twoHoursAgo.getDate() === now.getDate()) {
      expect(formatLastSeen(twoHoursAgo.toISOString(), false)).toMatch(
        /^last seen today at /
      );
    }
  });

  it("returns yesterday for previous calendar day", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(14, 30, 0, 0);
    expect(formatLastSeen(yesterday.toISOString(), false)).toMatch(
      /^last seen yesterday at /
    );
  });
});
