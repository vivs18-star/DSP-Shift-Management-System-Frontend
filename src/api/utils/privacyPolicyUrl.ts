/** Same-origin static page shipped in `public/`, used if the API is unreachable. */
export const FALLBACK_PRIVACY_POLICY_URL = '/privacy.html';

/**
 * Only absolute http(s) URLs from the API are trusted (matches the API's own
 * `resolvePrivacyPolicyUrl`); anything else falls back to the bundled page.
 */
export const resolvePrivacyPolicyUrl = (raw: unknown): string => {
  if (typeof raw !== 'string') return FALLBACK_PRIVACY_POLICY_URL;
  const value = raw.trim();
  return /^https?:\/\/\S+$/i.test(value) ? value : FALLBACK_PRIVACY_POLICY_URL;
};
