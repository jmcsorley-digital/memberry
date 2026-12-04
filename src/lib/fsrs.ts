import { createEmptyCard, default_w, fsrs, Rating, State, type Card, type Grade } from "ts-fsrs";

export type CardRow = {
  ease_factor: number;
  interval: number;
  next_review_date: string;
  stability: number | null;
  difficulty: number | null;
  reps: number;
  lapses: number;
  fsrs_state: number;
  last_review: string | null;
  due_at: string | null;
};

// Convert a stored row into an FSRS card. Cards that were only ever scheduled
// by SM-2 are seeded as "Review" cards whose stability equals their old interval.
export function toFsrsCard(row: CardRow, now = new Date()): Card {
  if (row.stability != null && row.difficulty != null) {
    return {
      ...createEmptyCard(now),
      due: new Date(row.due_at ?? row.next_review_date),
      stability: row.stability,
      difficulty: row.difficulty,
      reps: row.reps,
      lapses: row.lapses,
      state: row.fsrs_state as State,
      last_review: row.last_review ? new Date(row.last_review) : undefined,
    };
  }
  if (row.interval > 0) {
    const due = new Date(row.next_review_date + "T00:00:00Z");
    const last = new Date(due.getTime() - row.interval * 86400000);
    // Easier SM-2 cards (higher ease) start with lower difficulty (1–10 scale).
    const difficulty = Math.min(10, Math.max(1, 11 - (row.ease_factor - 1.3) * 5));
    return {
      ...createEmptyCard(now),
      due,
      stability: row.interval,
      difficulty,
      reps: 1,
      state: State.Review,
      last_review: last,
    };
  }
  return createEmptyCard(now);
}

// First-review stability per grade, in days: Again 1, Hard 7, Good 14, Easy 30.
const FIRST_STABILITY = [1, 7, 14, 30];
const WEIGHTS = default_w.map((v, i) => (i < 4 ? FIRST_STABILITY[i] : v));

// No same-day (minute) learning steps: reviews happen in short daily sessions, so a
// missed card comes back tomorrow rather than in 10 minutes.
export function scheduler(targetRetention = 0.9) {
  return fsrs({
    w: WEIGHTS,
    request_retention: Math.min(0.97, Math.max(0.7, targetRetention)),
    enable_fuzz: false,
    learning_steps: [],
    relearning_steps: [],
  });
}

/** Interval rules on every review: Again tomorrow, Hard within a week, Good at least 2 weeks, Easy at least a month. */
const GRADE_BOUNDS: Record<number, { min?: number; max?: number }> = {
  [Rating.Again]: { max: 1 },
  [Rating.Hard]: { max: 7 },
  [Rating.Good]: { min: 14 },
  [Rating.Easy]: { min: 30 },
};

/** Next state of a card after a grade, with the interval rules applied. */
export function scheduleNext(card: Card, now: Date, grade: Grade, targetRetention = 0.9): Card {
  const next = scheduler(targetRetention).next(card, now, grade).card;
  const b = GRADE_BOUNDS[grade];
  if (!b) return next;
  const days = Math.round((next.due.getTime() - now.getTime()) / 86400000);
  const bounded = Math.min(b.max ?? Infinity, Math.max(b.min ?? 0, days));
  if (bounded === days) return next;
  return { ...next, due: new Date(now.getTime() + bounded * 86400000), scheduled_days: bounded };
}

export const GRADES: { grade: Grade; label: string; key: string }[] = [
  { grade: Rating.Again, label: "Again", key: "1" },
  { grade: Rating.Hard, label: "Hard", key: "2" },
  { grade: Rating.Good, label: "Good", key: "3" },
  { grade: Rating.Easy, label: "Easy", key: "4" },
];

export function previewIntervals(card: Card, targetRetention: number, now = new Date()) {
  const out: Record<number, string> = {};
  for (const g of GRADES) out[g.grade] = formatGradeInterval(scheduleNext(card, now, g.grade, targetRetention).due.getTime() - now.getTime());
  return out;
}

const DAY_MS = 86400000;
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** Grade-button label in days, weeks, months or years. Short relearning steps
 *  (minutes or hours) read as "Today" since they come back in the same day. */
export function formatGradeInterval(ms: number): string {
  const days = Math.round(ms / DAY_MS);
  if (days < 1) return "Today";
  if (days < 14) return plural(days, "day");
  if (days < 60) return plural(Math.round(days / 7), "week");
  if (days < 365) return plural(Math.round(days / 30), "month");
  return plural(Math.round(days / 365), "year");
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min}m`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d}d`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo}mo`;
  return `${(d / 365).toFixed(1)}y`;
}

// Fields to write back to the cards table after a review.
export function toRowPatch(card: Card) {
  const dueIso = card.due.toISOString();
  return {
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    fsrs_state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : new Date().toISOString(),
    due_at: dueIso,
    next_review_date: dueIso.slice(0, 10),
    interval: card.scheduled_days,
    status: card.state === State.Review ? "review" : "learning",
  };
}
