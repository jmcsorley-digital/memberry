import { describe, it, expect } from "vitest";
import { reviewEmptyState } from "./review-empty-state";

describe("reviewEmptyState", () => {
  it("finished session wins", () => expect(reviewEmptyState({ sources: 0, cards: 0, filtered: true, sessionDone: 3 })).toBe("session-done"));
  it("topic filter with nothing due", () => expect(reviewEmptyState({ sources: 2, cards: 5, filtered: true, sessionDone: 0 })).toBe("filtered"));
  it("no sources", () => expect(reviewEmptyState({ sources: 0, cards: 0, filtered: false, sessionDone: 0 })).toBe("no-sources"));
  it("sources but no cards", () => expect(reviewEmptyState({ sources: 1, cards: 0, filtered: false, sessionDone: 0 })).toBe("nothing-in-review"));
  it("cards but none due", () => expect(reviewEmptyState({ sources: 1, cards: 4, filtered: false, sessionDone: 0 })).toBe("caught-up"));
});
