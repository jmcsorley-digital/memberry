import { describe, expect, it } from "vitest";
import { acceptanceMetadata, canSubmitSignup, TERMS_VERSION } from "./config";

describe("signup policy agreement", () => {
  it("blocks signup when agreement is required and not ticked", () => {
    expect(canSubmitSignup(false, true)).toBe(false);
  });
  it("allows signup once ticked", () => {
    expect(canSubmitSignup(true, true)).toBe(true);
  });
  it("records the accepted Terms version when ticked", () => {
    expect(acceptanceMetadata(true, true).terms_version).toBe(TERMS_VERSION);
  });
  it("records nothing when not required", () => {
    expect(acceptanceMetadata(true, false)).toEqual({});
  });
});
