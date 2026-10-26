import { describe, it, expect } from "vitest";
import { pickAnnouncement, type Announcement } from "./announcements";

const now = new Date("2026-11-01T00:00:00Z");
const base = (o: Partial<Announcement>): Announcement => ({
  id: "a", title: "t", summary: "s", details: "d", publishedAt: "2026-10-01T00:00:00Z", active: true, ...o,
});

describe("pickAnnouncement", () => {
  it("returns an active, published, unexpired item", () => {
    expect(pickAnnouncement([base({})], [], now)?.id).toBe("a");
  });
  it("hides future-dated items", () => {
    expect(pickAnnouncement([base({ publishedAt: "2026-12-01T00:00:00Z" })], [], now)).toBeNull();
  });
  it("hides expired items", () => {
    expect(pickAnnouncement([base({ expiresAt: "2026-10-31T00:00:00Z" })], [], now)).toBeNull();
  });
  it("hides inactive items", () => {
    expect(pickAnnouncement([base({ active: false })], [], now)).toBeNull();
  });
  it("hides already-read items", () => {
    expect(pickAnnouncement([base({})], ["a"], now)).toBeNull();
  });
  it("picks the newest eligible item", () => {
    const list = [base({ id: "old" }), base({ id: "new", publishedAt: "2026-10-20T00:00:00Z" })];
    expect(pickAnnouncement(list, [], now)?.id).toBe("new");
  });
  it("returns null for an empty list", () => {
    expect(pickAnnouncement([], [], now)).toBeNull();
  });
});
