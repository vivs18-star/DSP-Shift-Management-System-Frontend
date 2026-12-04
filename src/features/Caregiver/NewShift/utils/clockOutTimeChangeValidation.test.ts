import { describe, expect, it } from 'vitest';

import { getClockOutRequestedTimeErrorKey } from './clockOutTimeChangeValidation';

describe('getClockOutRequestedTimeErrorKey', () => {
  const clockInAt = '2026-08-20T20:00:00.000Z';
  const now = new Date('2026-08-21T14:00:00.000Z');

  it('rejects requested clock-out before clock-in on the same day', () => {
    expect(
      getClockOutRequestedTimeErrorKey(
        clockInAt,
        '2026-08-20T19:45:00.000Z',
        now
      )
    ).toBe('beforeClockIn');
  });

  it('allows requested clock-out on a later day before now', () => {
    expect(
      getClockOutRequestedTimeErrorKey(
        clockInAt,
        '2026-08-21T14:00:00.000Z',
        now
      )
    ).toBeNull();
  });

  it('rejects requested clock-out in the future', () => {
    expect(
      getClockOutRequestedTimeErrorKey(
        clockInAt,
        '2026-08-21T15:00:00.000Z',
        now
      )
    ).toBe('inFuture');
  });
});
