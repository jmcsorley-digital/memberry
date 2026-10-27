import { describe, expect, it } from "vitest";
import { isCategory, resolveTags } from "./classification";

const existing = [{ id: "t1", label: "Communication", slug: "communication" }];

describe("resolveTags", () => {
  it("reuses an existing tag for case and wording variants", () => {
    const r = resolveTags(["communication", "Communication skills"], existing);
    expect(r).toEqual([{ label: "Communication", slug: "communication", existingId: "t1" }]);
  });
  it("drops generic medium labels", () => {
    expect(resolveTags(["Video", "PDF", "Content", "Interesting", "Positioning"], []).map((t) => t.label)).toEqual(["Positioning"]);
  });
  it("keeps at most 5 tags", () => {
    expect(resolveTags(["A1", "B2", "C3", "D4", "E5", "F6"], [])).toHaveLength(5);
  });
  it("keeps genuinely different topics apart", () => {
    expect(resolveTags(["Metabolism", "Cellular respiration"], [])).toHaveLength(2);
  });
});

describe("isCategory", () => {
  it("only accepts the fixed broad categories", () => {
    expect(isCategory("Science")).toBe(true);
    expect(isCategory("Consulting")).toBe(false);
  });
});
