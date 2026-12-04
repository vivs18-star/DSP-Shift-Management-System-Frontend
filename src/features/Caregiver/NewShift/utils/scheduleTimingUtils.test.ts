import { describe, expect, it } from 'vitest';

import {
  combineScheduleDateAndTime,
  hasAnyValidEndTimeSlotForDate,
  isEndDateSelectable,
  isEndTimeValidForStart
} from './scheduleTimingUtils';

const june18_2026 = new Date(2026, 5, 18);
const minOffsetMs = 15 * 60_000;

describe('scheduleTimingUtils', () => {
  it('combines calendar date with HH:mm time in local time', () => {
    const combined = combineScheduleDateAndTime(june18_2026, '23:15');
    const parsed = new Date(combined);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(5);
    expect(parsed.getDate()).toBe(18);
    expect(parsed.getHours()).toBe(23);
    expect(parsed.getMinutes()).toBe(15);
  });

  it('allows 11:30 PM end on same day when start is 11:15 PM', () => {
    const startMs = new Date(2026, 5, 18, 23, 15, 0).getTime();
    const endTime = new Date(2026, 5, 18, 23, 30, 0);

    expect(
      isEndTimeValidForStart({
        startDate: june18_2026,
        endDate: june18_2026,
        startMs,
        endTime,
        minOffsetMs,
        nowMs: new Date(2026, 5, 16, 12, 0, 0).getTime()
      })
    ).toBe(true);
  });

  it('rejects same-day end date when no valid time slots remain', () => {
    const startMs = new Date(2026, 5, 17, 23, 45, 0).getTime();
    const startDate = new Date(2026, 5, 17);

    expect(
      hasAnyValidEndTimeSlotForDate({
        startDate,
        endDate: startDate,
        startMs,
        minOffsetMs,
        intervalMinutes: 15,
        nowMs: new Date(2026, 5, 16, 12, 0, 0).getTime()
      })
    ).toBe(false);
  });

  it('blocks end date on start day when start time leaves no valid end slot', () => {
    const startMs = new Date(2026, 5, 17, 23, 30, 0).getTime();
    const startDate = new Date(2026, 5, 17);

    expect(
      isEndDateSelectable({
        candidateDate: startDate,
        startDate,
        startMs,
        minEndDate: startDate,
        minOffsetMs,
        intervalMinutes: 15,
        nowMs: new Date(2026, 5, 16, 12, 0, 0).getTime()
      })
    ).toBe(true);

    const lateStartMs = new Date(2026, 5, 17, 23, 45, 0).getTime();
    expect(
      isEndDateSelectable({
        candidateDate: startDate,
        startDate,
        startMs: lateStartMs,
        minEndDate: startDate,
        minOffsetMs,
        intervalMinutes: 15,
        nowMs: new Date(2026, 5, 16, 12, 0, 0).getTime()
      })
    ).toBe(false);
  });
});
