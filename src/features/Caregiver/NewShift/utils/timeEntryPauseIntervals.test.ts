import { describe, expect, it } from 'vitest';

import {
  computeTimeEntryWorkedSeconds,
  resolveTimeOnShift,
  rowsToManualPauseIntervals,
  validatePauseIntervalRow
} from './timeEntryPauseIntervals';

const localIso = (year: number, month: number, day: number, hour: number, minute = 0) =>
  new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();

describe('timeEntryPauseIntervals', () => {
  it('resolves pause times within shift bounds', () => {
    const shiftStart = localIso(2026, 9, 11, 1, 30);
    const shiftEnd = localIso(2026, 9, 11, 21, 30);

    const resolved = resolveTimeOnShift(shiftStart, shiftEnd, '13:00');

    expect(resolved).not.toBeNull();
    expect(resolved?.getHours()).toBe(13);
    expect(resolved?.getMinutes()).toBe(0);
  });

  it('flags end time before start time', () => {
    expect(
      validatePauseIntervalRow(
        { id: '1', startTime: '12:00', endTime: '10:00' },
        localIso(2026, 9, 11, 1, 30),
        localIso(2026, 9, 11, 21, 30)
      )
    ).toBe('pauseEndBeforeStart');
  });

  it('flags lunch outside shift bounds', () => {
    expect(
      validatePauseIntervalRow(
        { id: '1', startTime: '12:00', endTime: '12:30' },
        localIso(2026, 9, 11, 1, 30),
        localIso(2026, 9, 11, 10, 30)
      )
    ).toBe('pauseOutsideShift');
  });

  it('subtracts valid lunch from worked time', () => {
    const shiftStart = localIso(2026, 9, 11, 1, 30);
    const shiftEnd = localIso(2026, 9, 11, 21, 30);
    const worked = computeTimeEntryWorkedSeconds(shiftStart, shiftEnd, [
      { id: '1', startTime: '12:00', endTime: '12:30' }
    ]);

    expect(worked).toBe(20 * 3600 - 30 * 60);
  });

  it('builds manual pause intervals from time rows', () => {
    const shiftStart = localIso(2026, 9, 11, 9, 0);
    const shiftEnd = localIso(2026, 9, 11, 17, 0);
    const { intervals, error } = rowsToManualPauseIntervals(
      [{ id: '1', startTime: '12:00', endTime: '12:30' }],
      'lunch',
      shiftStart,
      shiftEnd
    );

    expect(error).toBeNull();
    expect(intervals).toHaveLength(1);
    expect(intervals[0].kind).toBe('lunch');
    expect(new Date(intervals[0].endedAt).getTime()).toBeGreaterThan(
      new Date(intervals[0].startedAt).getTime()
    );
  });
});
