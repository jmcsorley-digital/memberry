import { describe, expect, it } from "vitest";
import { reviewReaction, reactionImage } from "./review-reaction";

describe("reviewReaction", () => {
  it("stays idle while an option is only selected", () => {
    expect(reviewReaction({ revealed: false, correct: null, error: false })).toBe("idle");
  });
  it("shows correct after a checked correct answer", () => {
    expect(reactionImage(reviewReaction({ revealed: true, correct: true, error: false }))).toBe("correct");
  });
  it("shows incorrect after a checked wrong answer", () => {
    expect(reactionImage(reviewReaction({ revealed: true, correct: false, error: false }))).toBe("incorrect");
  });
  it("self-rated flashcards keep the idle character", () => {
    const r = reviewReaction({ revealed: true, correct: null, error: false });
    expect(r).toBe("self-rated");
    expect(reactionImage(r)).toBe("idle");
  });
  it("errors never show the incorrect reaction", () => {
    const r = reviewReaction({ revealed: true, correct: false, error: true });
    expect(r).toBe("error");
    expect(reactionImage(r)).toBe("idle");
  });
});
