import { describe, expect, it } from 'vitest';

import {
  SHIFT_SUMMARY_MIN_LENGTH,
  getShiftSummaryLength,
  hasMinimumShiftSummaryLength
} from './shiftSummaryValidation';

describe('hasMinimumShiftSummaryLength', () => {
  it('requires 60 characters', () => {
    expect(SHIFT_SUMMARY_MIN_LENGTH).toBe(60);
    expect(hasMinimumShiftSummaryLength('a'.repeat(59))).toBe(false);
    expect(hasMinimumShiftSummaryLength('a'.repeat(60))).toBe(true);
  });

  it('counts spaces and punctuation inside the text', () => {
    const value = `${'Event. '.repeat(8)}done`;
    expect(value.length).toBeGreaterThanOrEqual(SHIFT_SUMMARY_MIN_LENGTH);
    expect(hasMinimumShiftSummaryLength(value)).toBe(true);
  });

  it('rejects whitespace-only text', () => {
    expect(hasMinimumShiftSummaryLength(' '.repeat(60))).toBe(false);
    expect(hasMinimumShiftSummaryLength('\n\t '.repeat(30))).toBe(false);
  });

  it('ignores leading and trailing whitespace like the API rule', () => {
    expect(hasMinimumShiftSummaryLength(`   ${'x'.repeat(59)}   `)).toBe(false);
    expect(hasMinimumShiftSummaryLength(`   ${'x'.repeat(60)}   `)).toBe(true);
  });

  it('handles empty values', () => {
    expect(hasMinimumShiftSummaryLength('')).toBe(false);
    expect(hasMinimumShiftSummaryLength(undefined)).toBe(false);
    expect(hasMinimumShiftSummaryLength(null)).toBe(false);
  });
});

describe('getShiftSummaryLength', () => {
  it('returns the trimmed length', () => {
    expect(getShiftSummaryLength(undefined)).toBe(0);
    expect(getShiftSummaryLength('   ')).toBe(0);
    expect(getShiftSummaryLength('  abc  ')).toBe(3);
  });
});
