import moment from 'moment-timezone';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '@/i18n';

import {
  addCalendarYearsToDateISO,
  differenceInPreferredCalendarDays,
  formatDate,
  formatDateISO,
  formatDateShort,
  formatDateShort2DigitYear,
  formatDateTime12Hour,
  formatLocalDateISO,
  formatWeekday,
  formatTimezoneOptionLabel,
  formatTime12Hour,
  getCurrentDateISO,
  getStartOfToday,
  isDateOnOrAfterToday,
  isToday,
  toUtcIsoFromPreferredLocalParts
} from './dateUtils';
import {
  getPreferredTimezone,
  setPreferredTimezone
} from './preferredTimezone';

describe('dateUtils preferred timezone', () => {
  const utcInstant = '2026-01-15T20:00:00.000Z'; // 12:00 PST / 15:00 EST

  beforeEach(async () => {
    await i18n.changeLanguage('en');
    moment.locale('en');
    setPreferredTimezone('America/Los_Angeles');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats Pacific afternoon for the UTC instant', () => {
    expect(formatTime12Hour(utcInstant)).toMatch(/12:00\s*PM/i);
  });

  it('formats Eastern when preference changes', () => {
    setPreferredTimezone('America/New_York');
    expect(formatTime12Hour(utcInstant)).toMatch(/3:00\s*PM/i);
  });

  it('formatDateTime12Hour includes preferred zone local calendar day', () => {
    const nextUtcDay = '2026-01-16T01:00:00.000Z';

    expect(formatDateTime12Hour(nextUtcDay)).toContain('Jan 15, 2026');
  });

  it('preserves date-only values as calendar dates without timezone shifting', () => {
    expect(formatDate('2026-01-15')).toBe('Jan 15, 2026');
    expect(formatDateShort('2026-01-15')).toBe('01/15/2026');
    expect(formatDateShort2DigitYear('2026-01-15')).toBe('01/15/26');
    expect(formatDateISO('2026-01-15')).toBe('2026-01-15');
  });

  it('continues shifting UTC instants onto the preferred calendar date', () => {
    expect(formatDate('2026-01-15T01:00:00.000Z')).toBe('Jan 14, 2026');
    expect(formatWeekday('2026-01-15T01:00:00.000Z')).toBe('Wednesday');
  });

  it('converts preferred-zone local picker parts to UTC', () => {
    expect(toUtcIsoFromPreferredLocalParts('2026-01-15', '12:00')).toBe(
      utcInstant
    );
  });

  it('formats a curated timezone option with its local time and abbreviation', () => {
    expect(
      formatTimezoneOptionLabel('America/Los_Angeles', moment.utc(utcInstant))
    ).toBe('Pacific Time 12:00 PM (PST)');
  });

  it('uses preferred-zone calendar boundaries for today checks', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-16T05:00:00.000Z'));
    setPreferredTimezone('Pacific/Honolulu');

    expect(isToday('2026-01-15T20:00:00.000Z')).toBe(true);
    expect(isToday('2026-01-15')).toBe(true);
    expect(getCurrentDateISO()).toBe('2026-01-15');
    expect(isDateOnOrAfterToday(new Date('2026-01-15T20:00:00.000Z'))).toBe(
      true
    );
    expect(isDateOnOrAfterToday(new Date(2026, 0, 15))).toBe(true);
    expect(isDateOnOrAfterToday(new Date(2026, 0, 14))).toBe(false);
  });

  it('calculates relative days from preferred-zone calendar dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-23T06:30:00.000Z'));
    setPreferredTimezone('America/Los_Angeles');

    expect(differenceInPreferredCalendarDays('2026-06-23T08:00:00.000Z')).toBe(
      1
    );
  });

  it('returns picker minDate with preferred today in browser-local components', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T18:00:00.000Z'));
    setPreferredTimezone('Asia/Tokyo');

    const minDate = getStartOfToday();

    expect([
      minDate.getFullYear(),
      minDate.getMonth(),
      minDate.getDate(),
      minDate.getHours()
    ]).toEqual([2026, 0, 16, 0]);
  });

  it('does not use UTC toISOString for admin today strings near midnight', () => {
    vi.useFakeTimers();
    // 10pm Pacific on Jan 15 is already Jan 16 UTC.
    vi.setSystemTime(new Date('2026-01-16T06:00:00.000Z'));
    setPreferredTimezone('America/Los_Angeles');

    expect(getCurrentDateISO()).toBe('2026-01-15');
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-01-16');
  });

  it('formats picker Date values from local calendar parts', () => {
    expect(formatLocalDateISO(new Date(2026, 0, 15, 23, 30))).toBe(
      '2026-01-15'
    );
  });

  it('adds calendar years in the preferred timezone', () => {
    expect(addCalendarYearsToDateISO('2026-01-15', 1)).toBe('2027-01-15');
  });

  it('ignores invalid timezone preferences', () => {
    setPreferredTimezone('Not/A_Timezone');

    expect(getPreferredTimezone()).toBe('America/Los_Angeles');
  });
});
