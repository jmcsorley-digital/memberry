// Single switch for the Privacy Policy and Terms of Use.
// While POLICIES_PUBLISHED is false the pages stay noindex, out of the sitemap,
// unlinked from the homepage, and the signup agreement checkbox is hidden.
export const POLICIES_PUBLISHED = true;

export const EFFECTIVE_DATE: string | null = "October 27, 2026";

// Published versions. Draft-period test acceptances used "2026-10-27" and
// therefore never count as acceptance of these published versions.
export const TERMS_VERSION = "2026-10-27.1";
export const PRIVACY_VERSION = "2026-10-27.1";

export const OPERATOR = "Maverick Marketer LLC";
export const OPERATOR_LOCATION = "Southington, Connecticut, United States";
export const PRIVACY_EMAIL = "privacy@memberry.co";
export const SUPPORT_EMAIL = "support@memberry.co";
export const ELIGIBILITY_TEXT = "adults aged 18 or older who are located in the United States";

/** Signup is allowed only when eligibility is confirmed and the agreement is ticked. */
export function canSubmitSignup(agreed: boolean, required = POLICIES_PUBLISHED, eligible = true): boolean {
  return !required || (agreed && eligible);
}

/** Metadata stored with a new account recording which versions were accepted. */
export function acceptanceMetadata(agreed: boolean, required = POLICIES_PUBLISHED, eligible = true) {
  if (!required || !agreed || !eligible) return {};
  return { terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, eligible_us_18: "true" };
}

/** A profile must have confirmed eligibility and accepted the current versions. */
export function needsPolicyAcceptance(
  p: { terms_version?: string | null; privacy_version?: string | null; eligibility_confirmed_at?: string | null } | null,
  required = POLICIES_PUBLISHED,
): boolean {
  if (!required) return false;
  return !p || p.terms_version !== TERMS_VERSION || p.privacy_version !== PRIVACY_VERSION || !p.eligibility_confirmed_at;
}
