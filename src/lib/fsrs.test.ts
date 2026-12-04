import { describe, it, expect } from "vitest";
import { Rating, State } from "ts-fsrs";
import { toFsrsCard, scheduler, formatInterval, formatGradeInterval } from "./fsrs";
import { estimatePdfQuestionTarget } from "./sm2";

const base = {
  ease_factor: 2.5, interval: 0, next_review_date: "2026-10-26", stability: null, difficulty: null,
  reps: 0, lapses: 0, fsrs_state: 0, last_review: null, due_at: null,
};

describe("FSRS", () => {
  it("new card rated Again comes back within minutes", () => {
    const now = new Date("2026-10-26T12:00:00Z");
    const next = scheduler(0.9).next(toFsrsCard(base, now), now, Rating.Again).card;
    expect(next.due.getTime() - now.getTime()).toBeLessThan(60 * 60 * 1000);
  });
  it("Easy schedules further out than Good", () => {
    const now = new Date("2026-10-26T12:00:00Z");
    const c = toFsrsCard(base, now);
    const f = scheduler(0.9);
    expect(f.next(c, now, Rating.Easy).card.due.getTime()).toBeGreaterThan(f.next(c, now, Rating.Good).card.due.getTime());
  });
  it("SM-2 card with a 6-day interval becomes a Review card with stability 6", () => {
    const c = toFsrsCard({ ...base, interval: 6 });
    expect(c.state).toBe(State.Review);
    expect(c.stability).toBe(6);
  });
  it("formats intervals", () => {
    expect(formatInterval(10 * 60000)).toBe("10m");
    expect(formatInterval(3 * 86400000)).toBe("3d");
  });

  it("labels grade buttons in days, weeks, months and years", () => {
    const d = 86400000;
    expect(formatGradeInterval(10 * 60000)).toBe("Today");
    expect(formatGradeInterval(d)).toBe("1 day");
    expect(formatGradeInterval(4 * d)).toBe("4 days");
    expect(formatGradeInterval(25 * d)).toBe("4 weeks");
    expect(formatGradeInterval(31 * d)).toBe("4 weeks");
    expect(formatGradeInterval(90 * d)).toBe("3 months");
    expect(formatGradeInterval(400 * d)).toBe("1 year");
  });
});

describe("PDF question count", () => {
  it("~1 question per 600 words, clamped 5–25", () => {
    expect(estimatePdfQuestionTarget("word ".repeat(6000)).target).toBe(9);
    expect(estimatePdfQuestionTarget("word ".repeat(100)).target).toBe(5);
    expect(estimatePdfQuestionTarget("word ".repeat(100000)).target).toBe(25);
  });
});
