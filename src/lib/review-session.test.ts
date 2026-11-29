import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import type { CardRow } from "./fsrs";
import {
  computeSessionStatus,
  evaluateReminder,
  intakeAllowance,
  isBacklogLarge,
  pickSession,
  shouldAutoAddMissedQuestion,
  type SessionCardInput,
} from "./review-session";
import { template as reminderTemplate } from "./email-templates/review-reminder";

function makeCard(
  id: string,
  sourceId: string,
  overrides: Partial<CardRow> = {},
): SessionCardInput {
  return {
    id,
    sourceId,
    row: {
      ease_factor: 2.5,
      interval: 0,
      next_review_date: "2026-11-29",
      stability: null,
      difficulty: null,
      reps: 0,
      lapses: 0,
      fsrs_state: State.New,
      last_review: null,
      due_at: "2026-11-29T00:00:00.000Z",
      ...overrides,
    },
  };
}

describe("auto-add missed quiz questions", () => {
  it("adds only on a wrong first answer when not already in reviews", () => {
    expect(shouldAutoAddMissedQuestion({ isFirstAttempt: true, isCorrect: false, alreadyInReview: false })).toBe(true);
    expect(shouldAutoAddMissedQuestion({ isFirstAttempt: false, isCorrect: false, alreadyInReview: false })).toBe(false);
    expect(shouldAutoAddMissedQuestion({ isFirstAttempt: true, isCorrect: true, alreadyInReview: false })).toBe(false);
    expect(shouldAutoAddMissedQuestion({ isFirstAttempt: true, isCorrect: false, alreadyInReview: true })).toBe(false);
  });
});

describe("daily session picking", () => {
  const now = new Date("2026-11-29T12:00:00.000Z");

  it("caps a large backlog to the user's daily goal (5, 10, or 20)", () => {
    const backlog = Array.from({ length: 132 }, (_, i) =>
      makeCard(`c-${i}`, `src-${i % 4}`, { due_at: `2026-11-28T${String(i % 24).padStart(2, "0")}:00:00.000Z` }),
    );
    expect(pickSession(backlog, 5, now)).toHaveLength(5);
    expect(pickSession(backlog, 10, now)).toHaveLength(10);
    expect(pickSession(backlog, 20, now)).toHaveLength(20);
  });

  it("prioritizes recently missed, then lowest FSRS retrievability, then new items", () => {
    const fresh = makeCard("new-1", "src-a", { fsrs_state: State.New, reps: 0 });
    const safeReview = makeCard("rev-safe", "src-b", {
      fsrs_state: State.Review,
      reps: 4,
      stability: 30,
      difficulty: 5,
      last_review: "2026-11-20T12:00:00.000Z",
      due_at: "2026-11-29T10:00:00.000Z",
    });
    const urgentReview = makeCard("rev-urgent", "src-c", {
      fsrs_state: State.Review,
      reps: 2,
      stability: 2,
      difficulty: 6,
      last_review: "2026-11-15T12:00:00.000Z",
      due_at: "2026-11-17T12:00:00.000Z",
    });
    const missed = makeCard("missed-1", "src-d", {
      fsrs_state: State.Relearning,
      reps: 3,
      lapses: 1,
      stability: 1,
      difficulty: 7,
      last_review: "2026-11-29T11:30:00.000Z",
      due_at: "2026-11-29T11:40:00.000Z",
    });

    const picked = pickSession([fresh, safeReview, urgentReview, missed], 10, now);
    expect(picked.map((c) => c.id)).toEqual(["missed-1", "rev-urgent", "rev-safe", "new-1"]);
  });

  it("mixes sources round-robin so one source does not take over", () => {
    const cards = [
      makeCard("a1", "src-a", { fsrs_state: State.Review, reps: 2, stability: 2, difficulty: 5, last_review: "2026-11-10T00:00:00.000Z" }),
      makeCard("a2", "src-a", { fsrs_state: State.Review, reps: 2, stability: 2.1, difficulty: 5, last_review: "2026-11-10T00:00:00.000Z" }),
      makeCard("a3", "src-a", { fsrs_state: State.Review, reps: 2, stability: 2.2, difficulty: 5, last_review: "2026-11-10T00:00:00.000Z" }),
      makeCard("b1", "src-b", { fsrs_state: State.Review, reps: 2, stability: 3, difficulty: 5, last_review: "2026-11-10T00:00:00.000Z" }),
      makeCard("c1", "src-c", { fsrs_state: State.Review, reps: 2, stability: 4, difficulty: 5, last_review: "2026-11-10T00:00:00.000Z" }),
    ];

    const picked = pickSession(cards, 4, now);
    expect(picked.map((c) => c.id)).toEqual(["a1", "b1", "c1", "a2"]);
  });
});

describe("new-card throttling when behind", () => {
  it("pauses new card intake when due backlog exceeds 3x daily goal and resumes once under control", () => {
    expect(isBacklogLarge(31, 10)).toBe(true);
    expect(intakeAllowance(10, 0, 31, 10)).toBe(0);
    expect(intakeAllowance(10, 0, 132, 10)).toBe(0);

    expect(isBacklogLarge(30, 10)).toBe(false);
    expect(intakeAllowance(10, 2, 30, 10)).toBe(8);

    // Scales with Light (5 -> threshold 15) and Intense (20 -> threshold 60)
    expect(intakeAllowance(10, 0, 16, 5)).toBe(0);
    expect(intakeAllowance(10, 0, 15, 5)).toBe(10);
    expect(intakeAllowance(10, 0, 61, 20)).toBe(0);
    expect(intakeAllowance(10, 0, 60, 20)).toBe(10);
  });
});

describe("session status and nav badge", () => {
  it("caps badge remaining to daily goal minus progress and flips to doneToday once finished", () => {
    const fresh = computeSessionStatus({ dailyGoal: 10, dueCount: 132, today: "2026-11-29" });
    expect(fresh).toEqual({ remaining: 10, doneToday: false, goal: 10, completedToday: 0 });

    const mid = computeSessionStatus({
      dailyGoal: 10,
      sessionDay: "2026-11-29",
      sessionProgress: 4,
      dueCount: 128,
      today: "2026-11-29",
    });
    expect(mid.remaining).toBe(6);
    expect(mid.doneToday).toBe(false);

    const done = computeSessionStatus({
      dailyGoal: 10,
      sessionDay: "2026-11-29",
      sessionProgress: 10,
      sessionDoneOn: "2026-11-29",
      dueCount: 122,
      today: "2026-11-29",
    });
    expect(done.remaining).toBe(0);
    expect(done.doneToday).toBe(true);
  });
});

describe("reminder email rules", () => {
  it("promises the short session count, never the raw backlog", () => {
    const decision = evaluateReminder({
      today: "2026-11-29",
      lastReviewedOn: "2026-11-27",
      lastReminderOn: "2026-11-28",
      sessionDoneOn: null,
      cadenceDays: 1,
      dailyGoal: 10,
      dueCount: 132,
    });
    expect(decision.send).toBe(true);
    expect(decision.sessionCards).toBe(10);
    expect(reminderTemplate.subject({ sessionCards: decision.sessionCards })).toBe(
      "Your 2-minute review is ready — 10 cards",
    );
  });

  it("sends daily when backlog is large even if user cadence is longer, but at most once per day", () => {
    const firstToday = evaluateReminder({
      today: "2026-11-29",
      lastReviewedOn: "2026-11-28",
      lastReminderOn: "2026-11-28",
      sessionDoneOn: null,
      cadenceDays: 7,
      dailyGoal: 10,
      dueCount: 45,
    });
    expect(firstToday.send).toBe(true);
    expect(firstToday.reason).toBe("backlog_daily");

    const secondToday = evaluateReminder({
      today: "2026-11-29",
      lastReviewedOn: "2026-11-28",
      lastReminderOn: "2026-11-29",
      sessionDoneOn: null,
      cadenceDays: 7,
      dailyGoal: 10,
      dueCount: 45,
    });
    expect(secondToday.send).toBe(false);
    expect(secondToday.reason).toBe("already_reminded_today");
  });

  it("skips the email if today's session is already done", () => {
    const decision = evaluateReminder({
      today: "2026-11-29",
      lastReviewedOn: "2026-11-29",
      lastReminderOn: null,
      sessionDoneOn: "2026-11-29",
      cadenceDays: 1,
      dailyGoal: 10,
      dueCount: 120,
    });
    expect(decision.send).toBe(false);
    expect(decision.reason).toBe("session_done_today");
  });

  it("respects cadence when backlog is under control", () => {
    const tooSoon = evaluateReminder({
      today: "2026-11-29",
      lastReviewedOn: "2026-11-28",
      lastReminderOn: "2026-11-28",
      sessionDoneOn: null,
      cadenceDays: 3,
      dailyGoal: 10,
      dueCount: 12,
    });
    expect(tooSoon.send).toBe(false);
    expect(tooSoon.reason).toBe("cadence_not_reached");
  });
});