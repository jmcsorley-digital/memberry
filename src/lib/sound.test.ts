import { describe, expect, it } from "vitest";
import { clampVolume, DEFAULT_PREFS, shouldPlay } from "./sound";

describe("sound rules", () => {
  it("is off by default", () => expect(DEFAULT_PREFS.enabled).toBe(false));
  it("never plays when muted", () => expect(shouldPlay({ enabled: false, volume: 1 }, false, new Set(), "a")).toBe(false));
  it("never plays in a background tab", () => expect(shouldPlay({ enabled: true, volume: 1 }, true, new Set(), "a")).toBe(false));
  it("plays each event only once", () => expect(shouldPlay({ enabled: true, volume: 1 }, false, new Set(["a"]), "a")).toBe(false));
  it("plays a new event when on and visible", () => expect(shouldPlay({ enabled: true, volume: 0.5 }, false, new Set(["a"]), "b")).toBe(true));
  it("never boosts volume above 1", () => expect(clampVolume(3)).toBe(1));
});
