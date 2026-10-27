import { describe, expect, it } from "vitest";
import { reminderLink, reminderText } from "./motivation";

describe("motivation reminders", () => {
  it("uses the saved takeaway as reminder text", () => expect(reminderText({ takeaway: " Start small. " })).toBe("Start small."));
  it("never invents text when the takeaway is missing", () => expect(reminderText({ takeaway: "" })).toBeNull());
  it("links study sources internally", () => expect(reminderLink({ url: "https://x.com", video_id: "v1" })).toEqual({ kind: "internal", id: "v1" }));
  it("keeps original external links", () => expect(reminderLink({ url: "https://youtu.be/a", video_id: null })).toEqual({ kind: "external", href: "https://youtu.be/a" }));
  it("rejects unsafe links", () => expect(reminderLink({ url: "javascript:alert(1)", video_id: null })).toBeNull());
  it("shows no link when none exists", () => expect(reminderLink({ url: "", video_id: null })).toBeNull());
});
