import { describe, expect, it } from 'vitest';

import {
  buildFindingsQuery,
  buildReviewPayload,
  findingSourceLabel,
  formatConfidence,
  isFindingReviewable,
  totalPagesFor
} from './findings';

describe('document review findings helpers', () => {
  it('builds the findings query, omitting status for ALL', () => {
    expect(buildFindingsQuery('PENDING_REVIEW', 2)).toEqual({
      status: 'PENDING_REVIEW',
      page: 2,
      limit: 20
    });
    expect(buildFindingsQuery('ALL', 1)).toEqual({ page: 1, limit: 20 });
    expect(buildFindingsQuery('DISMISSED', 0, 50)).toEqual({
      status: 'DISMISSED',
      page: 1,
      limit: 50
    });
  });

  it('labels the source of a finding', () => {
    expect(
      findingSourceLabel({ flaggedBy: 'AI', aiVerdict: 'MISMATCH', aiCheckedAt: 'x' })
    ).toBe('Monthly AI audit');
    expect(
      findingSourceLabel({ flaggedBy: 'BOT', aiVerdict: null, aiCheckedAt: null })
    ).toBe('Weekly bot');
    expect(
      findingSourceLabel({ flaggedBy: 'BOT', aiVerdict: 'MISMATCH', aiCheckedAt: 'x' })
    ).toBe('Weekly bot (AI checked)');
    expect(
      findingSourceLabel({ flaggedBy: null, aiVerdict: 'MATCH', aiCheckedAt: 'x' })
    ).toBe('Weekly bot + AI audit');
  });

  it('only allows reviewing pending findings', () => {
    expect(isFindingReviewable({ reviewStatus: 'PENDING_REVIEW' })).toBe(true);
    expect(isFindingReviewable({ reviewStatus: 'DISMISSED' })).toBe(false);
    expect(isFindingReviewable({ reviewStatus: 'CONFIRMED_MISMATCH' })).toBe(
      false
    );
    expect(isFindingReviewable({ reviewStatus: 'NOT_REQUIRED' })).toBe(false);
  });

  it('trims notes and drops them when blank', () => {
    expect(buildReviewPayload('DISMISSED', '   ')).toEqual({
      decision: 'DISMISSED'
    });
    expect(buildReviewPayload('CONFIRMED_MISMATCH', '  wrong folder ')).toEqual(
      { decision: 'CONFIRMED_MISMATCH', notes: 'wrong folder' }
    );
    expect(
      buildReviewPayload('DISMISSED', 'a'.repeat(2500)).notes
    ).toHaveLength(2000);
  });

  it('formats confidence and page counts', () => {
    expect(formatConfidence(0.85)).toBe('85%');
    expect(formatConfidence(null)).toBe('—');
    expect(totalPagesFor(0, 20)).toBe(1);
    expect(totalPagesFor(41, 20)).toBe(3);
  });
});
