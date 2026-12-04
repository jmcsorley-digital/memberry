import { describe, expect, it } from "vitest";
import { isExcluded, loadExcluded } from "./review-exclusions";

const fakeClient = (result: { data?: unknown; error?: unknown }) => ({
  from: () => ({ select: () => ({ eq: async () => result }) }),
});

describe("review exclusions", () => {
  it("collects removed questions and flashcards", async () => {
    const ex = await loadExcluded(fakeClient({ data: [{ question_id: "q1", flashcard_id: null }, { question_id: null, flashcard_id: "f1" }] }), "u");
    expect(isExcluded(ex, { questionId: "q1", flashcardId: null })).toBe(true);
    expect(isExcluded(ex, { questionId: null, flashcardId: "f1" })).toBe(true);
    expect(isExcluded(ex, { questionId: "q2", flashcardId: null })).toBe(false);
  });

  it("treats a lookup error (e.g. table not created yet) as nothing removed", async () => {
    const ex = await loadExcluded(fakeClient({ error: { message: "relation does not exist" } }), "u");
    expect(ex.questions.size + ex.flashcards.size).toBe(0);
  });
});
