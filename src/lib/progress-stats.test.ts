import { describe, expect, it } from "vitest";
import { buildCalendar, dayKeyInTz, dueSplit, filterByRange, forecast, groupMastery, pickNextStep, recallStats, type ProgressCard } from "./progress-stats";

const now = new Date("2026-10-27T18:00:00Z"); // Tue
const tz = "America/New_York";
const card = (id: string, dueAt: string | null, sourceId = "s1", extra: Partial<ProgressCard> = {}): ProgressCard => ({ id, dueAt, sourceId, mastered: false, practiced: false, ...extra });

describe("progress stats", () => {
  it("7-day range includes today and 6 prior local days only", () => {
    const rows = [
      { reviewed_at: "2026-10-21T12:00:00Z", result: "got_it", card_id: "a" },
      { reviewed_at: "2026-10-20T12:00:00Z", result: "got_it", card_id: "a" },
    ];
    expect(filterByRange(rows, "7d", now, tz)).toHaveLength(1);
    expect(filterByRange(rows, "all", now, tz)).toHaveLength(2);
  });

  it("recall has no rate when there are no reviews", () => {
    expect(recallStats([]).rate).toBeNull();
    expect(recallStats([{ reviewed_at: "", result: "got_it", card_id: "a" }, { reviewed_at: "", result: "missed", card_id: "a" }])).toEqual({ total: 2, recalled: 1, rate: 50 });
  });

  it("uses the timezone for day boundaries", () => {
    expect(dayKeyInTz(new Date("2026-10-27T02:00:00Z"), tz)).toBe("2026-10-26");
    expect(dayKeyInTz(new Date("2026-10-27T02:00:00Z"), "UTC")).toBe("2026-10-27");
  });

  it("calendar weeks start on Monday", () => {
    const cols = buildCalendar([], 12, now, tz);
    expect(cols).toHaveLength(12);
    expect(cols[11][0].key).toBe("2026-10-26");
    expect(new Date(`${cols[0][0].key}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it("splits overdue from due today and excludes later-today from due now", () => {
    const s = dueSplit([card("a", "2026-10-26T15:00:00Z"), card("b", "2026-10-27T13:00:00Z"), card("c", "2026-10-27T22:00:00Z")], now, tz);
    expect(s).toEqual({ overdue: 1, today: 1, total: 2, laterToday: 1 });
  });

  it("forecast counts each card once on days after today", () => {
    const f = forecast([card("a", "2026-10-28T15:00:00Z"), card("b", "2026-10-27T22:00:00Z")], 7, now, tz);
    expect(f[0]).toEqual({ key: "2026-10-28", n: 1 });
    expect(f.reduce((a, b) => a + b.n, 0)).toBe(1);
  });

  it("dedupes cards per group but lets topics overlap", () => {
    const keys = () => [{ id: "t1", label: "A" }, { id: "t1", label: "A" }, { id: "t2", label: "B" }];
    const rows = groupMastery([card("a", null, "s1", { practiced: true })], keys, now);
    expect(rows.map((r) => [r.id, r.total])).toEqual([["t1", 1], ["t2", 1]]);
    expect(rows[0].state).toBe("building");
  });

  it("next step falls back to explore when nothing is due", () => {
    expect(pickNextStep([], [], [], 0)).toEqual({ kind: "explore" });
  });
});
