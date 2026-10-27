import { describe, expect, it } from "vitest";
import { dailyShuffle } from "./mindset";

const items = Array.from({ length: 50 }, (_, i) => ({ id: `id-${String(i).padStart(2, "0")}` }));
const day = new Date(2026, 9, 27, 9);

describe("daily shuffle", () => {
  it("gives the same order all day for the same person", () => {
    const later = new Date(2026, 9, 27, 23, 30);
    expect(dailyShuffle(items, "u1", day).map((x) => x.id)).toEqual(dailyShuffle([...items].reverse(), "u1", later).map((x) => x.id));
  });
  it("changes the order the next day", () => {
    expect(dailyShuffle(items, "u1", day).map((x) => x.id)).not.toEqual(dailyShuffle(items, "u1", new Date(2026, 9, 28, 9)).map((x) => x.id));
  });
  it("gives different people different orders", () => {
    expect(dailyShuffle(items, "u1", day).map((x) => x.id)).not.toEqual(dailyShuffle(items, "u2", day).map((x) => x.id));
  });
  it("includes every item exactly once, so Next sees all before repeating", () => {
    const ids = dailyShuffle(items, "u1", day).map((x) => x.id);
    expect(new Set(ids).size).toBe(50);
    expect([...ids].sort()).toEqual(items.map((x) => x.id));
  });
});
