// Single switch for the Privacy Policy and Terms of Use.
// While POLICIES_PUBLISHED is false the pages stay noindex, out of the sitemap,
// unlinked from the homepage, and the signup agreement checkbox is hidden.
export const POLICIES_PUBLISHED = false;

// Set when the policies are actually published (e.g. "November 3, 2026").
export const EFFECTIVE_DATE: string | null = null;

export const TERMS_VERSION = "2026-10-27";
export const PRIVACY_VERSION = "2026-10-27";

export const OPERATOR = "Maverick Marketer LLC";
export const OPERATOR_LOCATION = "Southington, Connecticut, United States";
export const PRIVACY_EMAIL = "privacy@memberry.co";
export const SUPPORT_EMAIL = "support@memberry.co";

/** Signup is allowed only when the agreement is not required or has been ticked. */
export function canSubmitSignup(agreed: boolean, required = POLICIES_PUBLISHED): boolean {
  return !required || agreed;
}

/** Metadata stored with a new account recording which versions were accepted. */
export function acceptanceMetadata(agreed: boolean, required = POLICIES_PUBLISHED) {
  if (!required || !agreed) return {};
  return { terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION };
}
