import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDueReviewCount } from "./review-due";

describe("navigation Review count", () => {
  it("uses the queue timestamp cutoff and caps the badge to today's remaining session", async () => {
    const cutoff = new Date("2026-10-27T11:18:00Z");
    const filters: [string, string][] = [];
    const selections: string[] = [];
    const counts = [80, 52]; // 132 raw backlog
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
      from: vi.fn((table: string) => ({
        select: (columns: string) => {
          if (table === "profiles") {
            return {
              eq: () => ({
                maybeSingle: async () => ({
                  data: { daily_goal: 10, session_done_on: null, session_progress: 4, session_day: "2026-10-27" },
                  error: null,
                }),
              }),
            };
          }
          selections.push(columns);
          return { eq: () => ({ lte: (field: string, value: string) => {
            filters.push([field, value]);
            return Promise.resolve({ count: counts.shift(), error: null });
          } }) };
        },
      })),
    } as unknown as SupabaseClient;
    const status = await loadDueReviewCount(client, cutoff);
    expect(status.remaining).toBe(6);
    expect(status.doneToday).toBe(false);
    expect(filters).toEqual([["due_at", "2026-10-27T11:18:00.000Z"], ["due_at", "2026-10-27T11:18:00.000Z"]]);
    expect(selections).toEqual(["id, questions!inner(id)", "id, flashcards!inner(id, flashcard_decks!inner(id))"]);
  });
  it("does not turn a failed count into a misleading zero", async () => {
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
      from: (table: string) => ({
        select: () => ({
          eq: () => (table === "profiles"
            ? { maybeSingle: async () => ({ data: null, error: null }) }
            : { lte: async () => ({ count: null, error: new Error("unavailable") }) }),
        }),
      }),
    } as unknown as SupabaseClient;
    await expect(loadDueReviewCount(client)).rejects.toThrow("unavailable");
  });
});