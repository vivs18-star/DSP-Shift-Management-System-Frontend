import { describe, expect, it } from 'vitest';

import { computeElapsedSeconds } from './ElapsedTimer';

describe('computeElapsedSeconds', () => {
  it('subtracts lunch and freezes at endedAt', () => {
    const startedAt = '2026-01-01T10:00:00.000Z';
    const endedAt = '2026-01-01T11:00:00.000Z';
    expect(
      computeElapsedSeconds({
        startedAt,
        endedAt,
        deductSeconds: 600,
        nowMs: Date.parse('2026-01-01T12:00:00.000Z')
      })
    ).toBe(3000);
  });

  it('returns 0 without a start', () => {
    expect(computeElapsedSeconds({ startedAt: null })).toBe(0);
  });
});
