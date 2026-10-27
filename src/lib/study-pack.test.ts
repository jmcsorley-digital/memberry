import { describe, expect, it } from "vitest";
import { runPackTasks } from "./study-pack";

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
    expect(res[1].error).toBe("boom");
    expect(seen.sort()).toEqual(["flashcards", "summary", "workbook"]);
  });
});

import { packOutcomeMessage } from "./study-pack";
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
