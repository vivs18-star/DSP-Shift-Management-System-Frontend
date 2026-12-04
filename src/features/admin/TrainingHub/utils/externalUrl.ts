/** Mirrors the API DTO: `@IsUrl({ require_protocol: true, protocols: ['https'] })` + `@MaxLength(2000)`. */
export const EXTERNAL_URL_MAX_LENGTH = 2000;

/**
 * Returns true when `value` is empty (the field is optional) or a valid
 * absolute https:// URL the API will accept.
 */
export function isValidTrainingExternalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > EXTERNAL_URL_MAX_LENGTH) return false;
  if (/\s/.test(trimmed)) return false;
  if (!/^https:\/\//i.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return false;
    // class-validator requires a host with a TLD (or localhost-like names are rejected).
    return /^[^.]+(\.[^.]+)+$/.test(url.hostname);
  } catch {
    return false;
  }
}
