import { describe, expect, it } from "vitest";
import {
  highlightText,
  packOutcomeMessage,
  parseSummary,
  resolveBackTarget,
  runPackTasks,
  searchTranscript,
  splitTranscript,
} from "./study-pack";

describe("runPackTasks", () => {
  it("finishes the other steps when one fails", async () => {
    const seen: string[] = [];
    const res = await runPackTasks(
      [
        { key: "summary", run: async () => "ok" },
        { key: "flashcards", run: async () => { throw new Error("boom"); } },
        { key: "workbook", run: async () => 3 },
      ],
      (r) => seen.push(r.key),
    );
    expect(res.map((r) => r.ok)).toEqual([true, false, true]);
    expect(res[1]?.error).toBe("boom");
    expect(seen.sort()).toEqual(["flashcards", "summary", "workbook"]);
  });
});

describe("packOutcomeMessage", () => {
  it("says ready only when everything succeeded", () => {
    expect(packOutcomeMessage([{ name: "quiz", ok: true }, { name: "workbook", ok: true }]).text).toBe("Your study pack is ready.");
  });
  it("names the failed part instead of claiming the pack is ready", () => {
    expect(packOutcomeMessage([{ name: "quiz", ok: true }, { name: "workbook", ok: false }]).text).toBe("Your quiz is ready. The workbook needs another try.");
  });
  it("lists several parts", () => {
    const m = packOutcomeMessage([{ name: "quiz", ok: true }, { name: "summary", ok: true }, { name: "tags", ok: false }, { name: "workbook", ok: false }]);
    expect(m.text).toBe("Your quiz and your summary are ready. The tags and workbook need another try.");
    expect(m.tone).toBe("partial");
  });
  it("reports total failure", () => {
    expect(packOutcomeMessage([{ name: "quiz", ok: false }]).tone).toBe("error");
  });
});

describe("parseSummary", () => {
  it("parses Overview, Key points and Takeaway sections", () => {
    const raw = `Overview: A clear look at website compliance.

Key points:
- Review policies: Customize generated drafts to fit your site.
- Test accessibility yourself rather than relying only on plugins.

Takeaway: Build a repeatable launch checklist.`;
    const parsed = parseSummary(raw);
    expect(parsed.overview).toEqual(["A clear look at website compliance."]);
    expect(parsed.keyPoints).toEqual([
      { title: "Review policies", body: "Customize generated drafts to fit your site." },
      { title: null, body: "Test accessibility yourself rather than relying only on plugins." },
    ]);
    expect(parsed.takeaway).toBe("Build a repeatable launch checklist.");
  });

  it("keeps plain paragraphs without inventing key points", () => {
    const parsed = parseSummary("First paragraph.\n\nSecond paragraph.");
    expect(parsed.overview).toEqual(["First paragraph.", "Second paragraph."]);
    expect(parsed.keyPoints).toEqual([]);
    expect(parsed.takeaway).toBeNull();
  });
});

describe("splitTranscript and searchTranscript", () => {
  it("preserves timestamps only when present in the stored text", () => {
    const withTs = splitTranscript("[00:15] First line.\n[01:02] Second line.");
    expect(withTs).toEqual([
      { index: 0, timestamp: "00:15", text: "First line." },
      { index: 1, timestamp: "01:02", text: "Second line." },
    ]);
    const plain = splitTranscript("Paragraph one.\n\nParagraph two.");
    expect(plain.every((p) => p.timestamp === null)).toBe(true);
  });

  it("finds and highlights case-insensitive matches", () => {
    const paras = splitTranscript("Check your privacy policy.\n\nReview accessibility on every page.");
    const { results, matchCount } = searchTranscript(paras, "POLICY");
    expect(results).toHaveLength(1);
    expect(matchCount).toBe(1);
    expect(highlightText("Check your privacy policy.", "policy")).toEqual([
      { text: "Check your privacy ", match: false },
      { text: "policy", match: true },
      { text: ".", match: false },
    ]);
  });
});

describe("resolveBackTarget", () => {
  it("maps collection entry points and defaults safely to Library", () => {
    expect(resolveBackTarget("quizzes")).toEqual({ to: "/quizzes", label: "Back to Quizzes" });
    expect(resolveBackTarget("workbooks")).toEqual({ to: "/workbooks", label: "Back to Workbooks" });
    expect(resolveBackTarget("unknown")).toEqual({ to: "/library", label: "Back to Library" });
    expect(resolveBackTarget(undefined)).toEqual({ to: "/library", label: "Back to Library" });
  });
});