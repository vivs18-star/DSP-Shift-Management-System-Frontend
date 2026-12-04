/**
 * Minimum shift summary (notes) length, counted on trimmed text. Mirrors
 * UnityDspAPI's `MIN_SHIFT_NOTES_LENGTH` billing-readiness rule.
 */
export const SHIFT_SUMMARY_MIN_LENGTH = 60;

/** Character count used for the shift summary rule (leading/trailing whitespace ignored). */
export function getShiftSummaryLength(value?: string | null): number {
  return (value ?? '').trim().length;
}

export function hasMinimumShiftSummaryLength(value?: string | null): boolean {
  return getShiftSummaryLength(value) >= SHIFT_SUMMARY_MIN_LENGTH;
}
