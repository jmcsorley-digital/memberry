import { describe, expect, it } from "vitest";
import { acceptanceMetadata, canSubmitSignup, needsPolicyAcceptance, PRIVACY_VERSION, TERMS_VERSION } from "./config";

describe("signup agreement", () => {
  it("blocks signup without agreement or eligibility", () => {
    expect(canSubmitSignup(false, true, true)).toBe(false);
    expect(canSubmitSignup(true, true, false)).toBe(false);
    expect(canSubmitSignup(true, true, true)).toBe(true);
  });
  it("records versions and eligibility only when both confirmed", () => {
    expect(acceptanceMetadata(true, true, true)).toEqual({ terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, eligible_us_18: "true" });
    expect(acceptanceMetadata(true, true, false)).toEqual({});
  });
});

describe("existing users", () => {
  const now = "2026-10-27T00:00:00Z";
  it("draft-version acceptance does not count", () => {
    expect(needsPolicyAcceptance({ terms_version: "2026-10-27", privacy_version: "2026-10-27", eligibility_confirmed_at: now }, true)).toBe(true);
  });
  it("missing eligibility requires confirmation", () => {
    expect(needsPolicyAcceptance({ terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, eligibility_confirmed_at: null }, true)).toBe(true);
  });
  it("current acceptance passes", () => {
    expect(needsPolicyAcceptance({ terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, eligibility_confirmed_at: now }, true)).toBe(false);
  });
});
