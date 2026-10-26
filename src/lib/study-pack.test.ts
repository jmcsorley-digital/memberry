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
