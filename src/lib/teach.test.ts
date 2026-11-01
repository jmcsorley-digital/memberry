import { describe, expect, it } from "vitest";
import { chunkSource, contentVersion, filterCitations, practicedSections, sectionCountFor, validateAnswer } from "./teach";

describe("teach", () => {
  it("scales sections 3 to 5 by length", () => {
    expect(sectionCountFor(2000)).toBe(3);
    expect(sectionCountFor(10000)).toBe(4);
    expect(sectionCountFor(80000)).toBe(5);
  });
  it("versions change only when text changes", () => {
    expect(contentVersion("abc")).toBe(contentVersion("abc"));
    expect(contentVersion("abc")).not.toBe(contentVersion("abd"));
  });
  it("chunks into numbered passages", () => {
    const p = chunkSource("A sentence. ".repeat(300));
    expect(p.length).toBeGreaterThan(2);
    expect(p[0].n).toBe(1);
  });
  it("drops citations not linked to the section", () => {
    const f = filterCitations({ well: ["x"], revisit: [{ point: "y", kind: "missing", passages: [2, 9] }], follow_up: "q" }, [1, 2]);
    expect(f.revisit[0].passages).toEqual([2]);
  });
  it("counts only submitted attempts with feedback as practiced", () => {
    const s = practicedSections([
      { section_id: "a", status: "draft", feedback: null },
      { section_id: "b", status: "submitted", feedback: null },
      { section_id: "c", status: "submitted", feedback: { well: [] } },
    ]);
    expect([...s]).toEqual(["c"]);
  });
  it("rejects empty and over-limit answers", () => {
    expect(validateAnswer("  ")).not.toBeNull();
    expect(validateAnswer("x".repeat(4001))).not.toBeNull();
    expect(validateAnswer("fine")).toBeNull();
  });
});
