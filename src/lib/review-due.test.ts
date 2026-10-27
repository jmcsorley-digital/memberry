import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDueReviewCount } from "./review-due";

describe("navigation Review count", () => {
  it("uses the queue timestamp cutoff for both eligible card types and sums their actual counts", async () => {
    const cutoff = new Date("2026-10-27T11:18:00Z");
    const filters: [string, string][] = [];
    const selections: string[] = [];
    const counts = [4, 5];
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
      from: vi.fn(() => ({
        select: (columns: string) => {
          selections.push(columns);
          return { eq: () => ({ lte: (field: string, value: string) => {
            filters.push([field, value]);
            return Promise.resolve({ count: counts.shift(), error: null });
          } }) };
        },
      })),
    } as unknown as SupabaseClient;
    expect(await loadDueReviewCount(client, cutoff)).toBe(9);
    expect(filters).toEqual([["due_at", "2026-10-27T11:18:00.000Z"], ["due_at", "2026-10-27T11:18:00.000Z"]]);
    expect(selections).toEqual(["id, questions!inner(id)", "id, flashcards!inner(id, flashcard_decks!inner(id))"]);
  });
  it("does not turn a failed count into a misleading zero", async () => {
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
      from: () => ({ select: () => ({ eq: () => ({ lte: async () => ({ count: null, error: new Error("unavailable") }) }) }) }),
    } as unknown as SupabaseClient;
    await expect(loadDueReviewCount(client)).rejects.toThrow("unavailable");
  });
});