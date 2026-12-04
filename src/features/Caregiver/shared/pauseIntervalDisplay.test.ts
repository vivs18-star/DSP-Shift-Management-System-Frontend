import { describe, expect, it } from 'vitest';

import {
  formatPauseDurationLabel,
  sumPauseIntervals
} from './pauseIntervalDisplay';

describe('formatPauseDurationLabel', () => {
  it('includes seconds under one hour', () => {
    expect(formatPauseDurationLabel(0)).toBe('0m00s');
    expect(formatPauseDurationLabel(23)).toBe('0m23s');
    expect(formatPauseDurationLabel(65)).toBe('1m05s');
  });

  it('includes hours minutes and seconds', () => {
    expect(formatPauseDurationLabel(3723)).toBe('1h02m03s');
  });
});

describe('sumPauseIntervals', () => {
  it('sums Admin intervals separately from lunch', () => {
    expect(
      sumPauseIntervals(
        [
          {
            kind: 'admin',
            index: 1,
            startedAt: '2026-06-22T09:00:00.000Z',
            endedAt: '2026-06-22T09:10:00.000Z',
            durationSeconds: 600
          },
          {
            kind: 'lunch',
            index: 1,
            startedAt: '2026-06-22T10:00:00.000Z',
            endedAt: '2026-06-22T10:30:00.000Z',
            durationSeconds: 1800
          },
          {
            kind: 'admin',
            index: 2,
            startedAt: '2026-06-22T11:00:00.000Z',
            endedAt: '2026-06-22T11:05:00.000Z',
            durationSeconds: 300
          }
        ],
        'admin'
      )
    ).toBe(900);
  });
});
