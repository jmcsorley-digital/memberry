import { describe, it, expect } from "vitest";
import { intakeRemaining, pickIntake, type Candidate } from "./review-intake";
import { pickFormat, fuzzyMatch, isMastered, blankWord } from "./review-formats";

const c = (id: string, src: string, at: string): Candidate => ({ kind: "question", id, sourceId: src, sourceCreatedAt: at });

describe("daily intake", () => {
  it("caps at the daily allowance minus what was already added", () => {
    expect(intakeRemaining(10, 3)).toBe(7);
    expect(intakeRemaining(10, 12)).toBe(0);
    expect(intakeRemaining(80, 0)).toBe(50);
  });
  it("picks oldest source first and round-robins", () => {
    const picks = pickIntake([c("b1", "B", "2026-02"), c("b2", "B", "2026-02"), c("a1", "A", "2026-01"), c("a2", "A", "2026-01")], 3);
    expect(picks.map((p) => p.id)).toEqual(["a1", "b1", "a2"]);
  });
});

describe("add all", () => {
  it("returns every candidate when the limit equals the total", () => {
    const all = [c("a1", "A", "1"), c("a2", "A", "1"), c("b1", "B", "2"), c("b2", "B", "2"), c("b3", "B", "2")];
    expect(pickIntake(all, all.length)).toHaveLength(5);
  });
});

describe("mastered", () => {
  it("needs review state and 180+ days", () => {
    expect(isMastered(2, 180)).toBe(true);
    expect(isMastered(2, 179)).toBe(false);
    expect(isMastered(1, 400)).toBe(false);
  });
});

describe("pickFormat", () => {
  const ans = "Compound interest grows exponentially over time";
  it("new quiz cards stay multiple choice", () => {
    expect(pickFormat({ kind: "quiz", stability: null, reps: 0, hasChoices: true, answer: ans })).toBe("mcq");
  });
  it("well-known quiz cards ask for typed recall", () => {
    expect(pickFormat({ kind: "quiz", stability: 60, reps: 6, hasChoices: true, answer: ans }, () => 0.1)).toBe("typed");
  });
  it("new flashcards flip", () => {
    expect(pickFormat({ kind: "flashcard", stability: 1, reps: 1, hasChoices: false, answer: ans })).toBe("flip");
  });
  it("blanks the longest word", () => {
    expect(blankWord(ans)).toBe("exponentially");
  });
});

describe("fuzzyMatch", () => {
  it("ignores case, punctuation and small typos", () => {
    expect(fuzzyMatch("Photosynthsis!", "photosynthesis")).toBe(true);
    expect(fuzzyMatch("mitochondria", "photosynthesis")).toBe(false);
  });
});
