import { describe, it, expect } from "vitest";
import { parseActions, actionTargetsOwned, needsApproval, MAX_ADD_TO_REVIEW } from "./tutor-actions";

const mine = "11111111-1111-4111-8111-111111111111";
const theirs = "22222222-2222-4222-8222-222222222222";
const block = (o: unknown) => "```memberry-action\n" + JSON.stringify(o) + "\n```";

describe("Ask Memberry action proposals", () => {
  it("extracts a valid proposal and hides the block from the reply text", () => {
    const r = parseActions(`Nice work!\n${block({ type: "add_to_review", source_id: mine, count: 8 })}`);
    expect(r.text).toBe("Nice work!");
    expect(r.actions).toEqual([{ type: "add_to_review", source_id: mine, count: 8 }]);
  });

  it("rejects adding more than 50 items to review", () => {
    const r = parseActions(block({ type: "add_to_review", source_id: mine, count: MAX_ADD_TO_REVIEW + 1 }));
    expect(r.actions).toHaveLength(0);
  });

  it("refuses proposals that target a source you don't own", () => {
    const owned = new Set([mine]);
    expect(actionTargetsOwned({ type: "add_tags", source_id: theirs, tags: ["x"] }, owned)).toBe(false);
    expect(actionTargetsOwned({ type: "add_tags", source_id: mine, tags: ["x"] }, owned)).toBe(true);
  });

  it("changes need approval; practice quizzes don't", () => {
    expect(needsApproval({ type: "add_to_review", source_id: mine, count: 3 })).toBe(true);
    expect(needsApproval({ type: "more_questions", source_id: mine, count: 3 })).toBe(true);
    expect(needsApproval({ type: "quiz", source_id: null, count: 3 })).toBe(false);
  });

  it("drops unknown action types", () => {
    expect(parseActions(block({ type: "delete_source", source_id: mine })).actions).toHaveLength(0);
  });
});
