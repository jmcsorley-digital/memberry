import { describe, it, expect } from "vitest";
import { toWireContext, parseWireContext, buildTutorContextBlock, contextLabel } from "./tutor-context";

describe("tutor context", () => {
  it("never sends the correct answer before reveal", () => {
    const w = toWireContext({ key: "r", kind: "review", correctAnswer: "42", revealed: false });
    expect(w.correct_answer).toBeNull();
  });
  it("sends the correct answer after reveal", () => {
    const w = toWireContext({ key: "r", kind: "review", correctAnswer: "42", revealed: true });
    expect(w.correct_answer).toBe("42");
  });
  it("server drops a client-supplied answer when not revealed", () => {
    const w = parseWireContext({ kind: "review", correct_answer: "42", revealed: false });
    expect(w?.correct_answer).toBeNull();
  });
  it("server rejects malformed source ids", () => {
    expect(parseWireContext({ kind: "source", source_id: "../x" })?.source_id).toBeNull();
  });
  it("pre-reveal review prompt forbids revealing the answer", () => {
    const block = buildTutorContextBlock(parseWireContext({ kind: "review" }), null, []);
    expect(block).toContain("NOT been revealed");
  });
  it("says when the source was not available", () => {
    const block = buildTutorContextBlock(
      parseWireContext({ kind: "source", source_id: "11111111-1111-1111-1111-111111111111" }), null, []);
    expect(block).toContain("no source material was read");
  });
  it("builds a readable label", () => {
    expect(contextLabel({ key: "k", kind: "source", sourceTitle: "Personal branding", questionLabel: "Question 3" }))
      .toBe("Personal branding · Question 3");
  });
});
