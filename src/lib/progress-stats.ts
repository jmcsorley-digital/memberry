// Pure helpers for the Progress page. All day boundaries use one IANA timezone.
export type RangeKey = "7d" | "30d" | "all";
export type ReviewRow = { reviewed_at: string; result: string; card_id: string };
export type ProgressCard = {
  id: string;
  dueAt: string | null;
  sourceId: string | null;
  mastered: boolean;
  practiced: boolean;
};

export function browserTimezone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
}

/** YYYY-MM-DD for the instant in the given timezone. */
export function dayKeyInTz(d: Date, tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${g("year")}-${g("month")}-${g("day")}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Add days to a YYYY-MM-DD key (calendar math, timezone-free). */
export function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function rangeStartKey(range: RangeKey, todayKey: string): string | null {
  if (range === "all") return null;
  return addDays(todayKey, range === "7d" ? -6 : -29);
}

export function filterByRange(reviews: ReviewRow[], range: RangeKey, now: Date, tz: string): ReviewRow[] {
  const start = rangeStartKey(range, dayKeyInTz(now, tz));
  if (!start) return reviews;
  return reviews.filter((r) => dayKeyInTz(new Date(r.reviewed_at), tz) >= start);
}

export function recallStats(reviews: ReviewRow[]) {
  const total = reviews.length;
  const recalled = reviews.filter((r) => r.result === "got_it").length;
  return { total, recalled, rate: total ? Math.round((recalled / total) * 100) : null };
}

export type CalendarDay = { key: string; n: number; future: boolean };
/** Monday-aligned columns of 7 days ending in the week containing today. */
export function buildCalendar(reviews: ReviewRow[], weeks: number, now: Date, tz: string): CalendarDay[][] {
  const counts = new Map<string, number>();
  for (const r of reviews) {
    const k = dayKeyInTz(new Date(r.reviewed_at), tz);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const today = dayKeyInTz(now, tz);
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon=0
  const start = addDays(today, -dow - (weeks - 1) * 7);
  const cols: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const key = addDays(start, w * 7 + d);
      col.push({ key, n: counts.get(key) ?? 0, future: key > today });
    }
    cols.push(col);
  }
  return cols;
}

/** Due now = due_at <= now (same rule as Review and the sidebar badge). */
export function dueSplit(cards: ProgressCard[], now: Date, tz: string) {
  const today = dayKeyInTz(now, tz);
  let overdue = 0, today_ = 0, laterToday = 0;
  for (const c of cards) {
    if (!c.dueAt) continue;
    const t = new Date(c.dueAt);
    if (t.getTime() <= now.getTime()) {
      if (dayKeyInTz(t, tz) < today) overdue++; else today_++;
    } else if (dayKeyInTz(t, tz) === today) laterToday++;
  }
  return { overdue, today: today_, total: overdue + today_, laterToday };
}

/** Cards scheduled on each of the next `days` days after today. Each card counted once. */
export function forecast(cards: ProgressCard[], days: number, now: Date, tz: string) {
  const today = dayKeyInTz(now, tz);
  const out = Array.from({ length: days }, (_, i) => ({ key: addDays(today, i + 1), n: 0 }));
  const idx = new Map(out.map((o, i) => [o.key, i]));
  for (const c of cards) {
    if (!c.dueAt) continue;
    const i = idx.get(dayKeyInTz(new Date(c.dueAt), tz));
    if (i !== undefined) out[i].n++;
  }
  return out;
}

export type GroupState = "not_practiced" | "building" | "mastered";
export type GroupRow = { id: string; label: string; total: number; mastered: number; practiced: number; due: number; pct: number; state: GroupState };

/** Group cards by keys; a card is counted at most once per group. */
export function groupMastery(
  cards: ProgressCard[],
  keysForSource: (sourceId: string) => { id: string; label: string }[],
  now: Date,
): GroupRow[] {
  const groups = new Map<string, { label: string; ids: Set<string>; m: number; p: number; d: number }>();
  for (const c of cards) {
    if (!c.sourceId) continue;
    for (const k of keysForSource(c.sourceId)) {
      const g = groups.get(k.id) ?? { label: k.label, ids: new Set(), m: 0, p: 0, d: 0 };
      if (g.ids.has(c.id)) continue;
      g.ids.add(c.id);
      if (c.mastered) g.m++;
      if (c.practiced) g.p++;
      if (c.dueAt && new Date(c.dueAt).getTime() <= now.getTime()) g.d++;
      groups.set(k.id, g);
    }
  }
  return [...groups.entries()].map(([id, g]) => {
    const total = g.ids.size;
    const state: GroupState = g.p === 0 ? "not_practiced" : g.m === total ? "mastered" : "building";
    return { id, label: g.label, total, mastered: g.m, practiced: g.p, due: g.d, pct: Math.round((g.m / total) * 100), state };
  }).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

export type NextStep =
  | { kind: "review"; scope: "tag" | "category" | "source"; id: string; label: string; due: number }
  | { kind: "review-all"; due: number }
  | { kind: "explore" };

export function pickNextStep(topics: GroupRow[], categories: GroupRow[], sources: GroupRow[], totalDue: number): NextStep {
  const best = (rows: GroupRow[]) => rows.filter((r) => r.due > 0).sort((a, b) => b.due - a.due || a.label.localeCompare(b.label))[0];
  const t = best(topics);
  if (t) return { kind: "review", scope: "tag", id: t.id, label: t.label, due: t.due };
  const c = best(categories);
  if (c) return { kind: "review", scope: "category", id: c.id, label: c.label, due: c.due };
  const s = best(sources);
  if (s) return { kind: "review", scope: "source", id: s.id, label: s.label, due: s.due };
  if (totalDue > 0) return { kind: "review-all", due: totalDue };
  return { kind: "explore" };
}
