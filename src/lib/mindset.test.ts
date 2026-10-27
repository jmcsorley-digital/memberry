import { describe, it, expect } from "vitest";
import { nextIndex } from "./mindset";

describe("nextIndex", () => {
  it("never repeats the current affirmation", () => {
    for (const r of [0, 0.3, 0.99]) for (let c = 0; c < 4; c++) expect(nextIndex(4, c, () => r)).not.toBe(c);
  });
  it("stays at 0 with one affirmation", () => expect(nextIndex(1, 0)).toBe(0));
});
