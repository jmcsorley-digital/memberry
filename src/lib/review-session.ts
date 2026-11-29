import { State } from "ts-fsrs";
import { toFsrsCard, type CardRow } from "./fsrs";

export const DAILY_GOAL_OPTIONS = [5, 10, 20] as const;
export type DailyGoal = (typeof DAILY_GOAL_OPTIONS)[number];
export const DEFAULT_DAILY_GOAL: DailyGoal = 10;
export const BACKLOG_THROTTLE_MULTIPLIER = 3;

export const DAILY_GOAL_META: { value: DailyGoal; label: string; hint: string }[] = [
  { value: 5, label: "Light (5 cards)", hint: "About 1 minute a day." },
  { value: 10, label: "Regular (10 cards)", hint: "About 2–3 minutes a day." },
  { value: 20, label: "Intense (20 cards)", hint: "About 4–5 minutes a day." },
];

export function normalizeDailyGoal(value: number | null | undefined): DailyGoal {
  if (value === 5 || value === 10 || value === 20) return value;
  return DEFAULT_DAILY_GOAL;
}

export function estimateSessionMinutes(cards: number): string {
  const mins = Math.max(1, Math.round(cards / 5));
  return `${mins}-minute`;
}

export function shouldAutoAddMissedQuestion(opts: {
  isFirstAttempt: boolean;
  isCorrect: boolean;
  alreadyInReview: boolean;
}): boolean {
  return opts.isFirstAttempt && !opts.isCorrect && !opts.alreadyInReview;
}

export function isBacklogLarge(dueCount: number, dailyGoal: number): boolean {
  return dueCount > normalizeDailyGoal(dailyGoal) * BACKLOG_THROTTLE_MULTIPLIER;
}

export function intakeAllowance(
  perDay: number,
  addedToday: number,
  dueCount: number,
  dailyGoal: number,
): number {
  if (isBacklogLarge(dueCount, dailyGoal)) return 0;
  return Math.max(0, Math.min(50, perDay) - addedToday);
}

export type SessionCardInput = {
  id: string;
  sourceId: string | null;
  row: CardRow;
};

function retrievability(row: CardRow, now: Date): number {
  const card = toFsrsCard(row, now);
  const stability = Math.max(0.1, card.stability || 0.1);
  const lastMs = card.last_review ? card.last_review.getTime() : card.due.getTime();
  const elapsedDays = Math.max(0, (now.getTime() - lastMs) / 86_400_000);
  // Standard FSRS power-law forgetting curve: (1 + (19/81) * t / S)^(-0.5)
  return Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
}

function cardTier(row: CardRow, now: Date): 0 | 1 | 2 {
  const state = row.fsrs_state as State;
  if (state === State.Relearning) return 0;
  if (state === State.Learning && (row.reps > 0 || row.lapses > 0)) return 0;
  if (row.lapses > 0 && row.last_review) {
    const ageMs = now.getTime() - new Date(row.last_review).getTime();
    if (ageMs <= 48 * 3_600_000) return 0;
  }
  if (state === State.Review || row.reps > 0 || row.interval > 0) return 1;
  return 2;
}

function dueMs(row: CardRow): number {
  return new Date(row.due_at ?? `${row.next_review_date}T00:00:00Z`).getTime();
}

function roundRobinBySource<T extends SessionCardInput>(sorted: T[]): T[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const item of sorted) {
    const key = item.sourceId ?? `__none__:${item.id}`;
    const list = groups.get(key);
    if (list) list.push(item);
    else {
      groups.set(key, [item]);
      order.push(key);
    }
  }
  const out: T[] = [];
  let idx = 0;
  while (out.length < sorted.length) {
    let pushed = false;
    for (const key of order) {
      const list = groups.get(key)!;
      if (idx < list.length) {
        out.push(list[idx]!);
        pushed = true;
      }
    }
    if (!pushed) break;
    idx++;
  }
  return out;
}

/**
 * Picks up to `limit` due cards for a short daily session:
 * 1. Recently missed (learning/relearning) — most recently missed first
 * 2. Most at-risk due review cards — lowest FSRS retrievability first
 * 3. New items — oldest due first
 * Within each tier, cards are interleaved round-robin across sources.
 */
export function pickSession<T extends SessionCardInput>(
  cards: T[],
  limit: number,
  now = new Date(),
): T[] {
  if (limit <= 0 || cards.length === 0) return [];
  const missed: T[] = [];
  const review: T[] = [];
  const fresh: T[] = [];

  for (const c of cards) {
    const tier = cardTier(c.row, now);
    if (tier === 0) missed.push(c);
    else if (tier === 1) review.push(c);
    else fresh.push(c);
  }

  missed.sort((a, b) => {
    const aLast = a.row.last_review ? new Date(a.row.last_review).getTime() : 0;
    const bLast = b.row.last_review ? new Date(b.row.last_review).getTime() : 0;
    if (bLast !== aLast) return bLast - aLast;
    return dueMs(a.row) - dueMs(b.row);
  });

  review.sort((a, b) => {
    const diff = retrievability(a.row, now) - retrievability(b.row, now);
    if (Math.abs(diff) > 1e-6) return diff;
    return dueMs(a.row) - dueMs(b.row);
  });

  fresh.sort((a, b) => dueMs(a.row) - dueMs(b.row));

  const combined = [
    ...roundRobinBySource(missed),
    ...roundRobinBySource(review),
    ...roundRobinBySource(fresh),
  ];
  return combined.slice(0, limit);
}

export type SessionStatus = {
  remaining: number;
  doneToday: boolean;
  goal: DailyGoal;
  completedToday: number;
};

export function computeSessionStatus(opts: {
  dailyGoal?: number | null;
  sessionDoneOn?: string | null;
  sessionProgress?: number | null;
  sessionDay?: string | null;
  dueCount: number;
  today: string;
}): SessionStatus {
  const goal = normalizeDailyGoal(opts.dailyGoal);
  const doneToday = opts.sessionDoneOn === opts.today;
  const completedToday = opts.sessionDay === opts.today ? Math.max(0, opts.sessionProgress ?? 0) : 0;
  if (doneToday) {
    return { remaining: 0, doneToday: true, goal, completedToday };
  }
  const goalLeft = Math.max(0, goal - completedToday);
  const remaining = Math.min(goalLeft, Math.max(0, opts.dueCount));
  return { remaining, doneToday: false, goal, completedToday };
}

export function isCadenceDue(
  lastReviewedOn: string | null,
  cadenceDays: number,
  todayISO: string,
): boolean {
  if (!lastReviewedOn) return true;
  const last = new Date(`${lastReviewedOn}T00:00:00Z`).getTime();
  const today = new Date(`${todayISO}T00:00:00Z`).getTime();
  const diffDays = Math.round((today - last) / 86_400_000);
  return diffDays >= Math.max(1, cadenceDays);
}

export type ReminderDecision = {
  send: boolean;
  reason: "session_done_today" | "already_reminded_today" | "cadence_not_reached" | "backlog_daily" | "due" | "nudge";
  sessionCards: number;
};

export function evaluateReminder(opts: {
  today: string;
  lastReviewedOn: string | null;
  lastReminderOn: string | null;
  sessionDoneOn: string | null;
  cadenceDays: number;
  dailyGoal: number;
  dueCount: number;
}): ReminderDecision {
  if (opts.sessionDoneOn === opts.today) {
    return { send: false, reason: "session_done_today", sessionCards: 0 };
  }
  if (opts.lastReminderOn === opts.today) {
    return { send: false, reason: "already_reminded_today", sessionCards: 0 };
  }
  const goal = normalizeDailyGoal(opts.dailyGoal);
  const largeBacklog = isBacklogLarge(opts.dueCount, goal);
  if (!largeBacklog && !isCadenceDue(opts.lastReviewedOn, opts.cadenceDays, opts.today)) {
    return { send: false, reason: "cadence_not_reached", sessionCards: 0 };
  }
  const sessionCards = Math.min(goal, Math.max(0, opts.dueCount));
  if (sessionCards === 0) {
    return { send: true, reason: "nudge", sessionCards: 0 };
  }
  return { send: true, reason: largeBacklog ? "backlog_daily" : "due", sessionCards };
}