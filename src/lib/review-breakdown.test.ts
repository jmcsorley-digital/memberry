import { describe, expect, it } from "vitest";
import { reviewBreakdown } from "./review-breakdown";

describe("reviewBreakdown", () => {
  it("splits the total into quiz questions and flashcards", () => {
    expect(reviewBreakdown(12, 5)).toBe("Includes 5 quiz questions + 7 flashcards from this source");
  });

  it("uses singular wording", () => {
    expect(reviewBreakdown(2, 1)).toBe("Includes 1 quiz question + 1 flashcard from this source");
  });

  it("returns nothing when only quiz questions are pending", () => {
    expect(reviewBreakdown(5, 5)).toBeNull();
    expect(reviewBreakdown(0, 0)).toBeNull();
  });

  it("names flashcards alone when no quiz questions are pending", () => {
    expect(reviewBreakdown(7, 0)).toBe("Includes 7 flashcards from this source");
  });

  it("clamps a quiz count larger than the total", () => {
    expect(reviewBreakdown(3, 9)).toBeNull();
  });
});
