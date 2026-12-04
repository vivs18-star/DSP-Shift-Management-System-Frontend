import { describe, expect, it } from 'vitest';

import {
  applyLegacyCarePlanTiming,
  CARE_PLAN_FREQUENCY_KINDS,
  isCarePlanFrequencyKind,
  parseTimingNumber,
  timingParamsForKind,
  validateCarePlanTiming
} from './carePlanTiming';

describe('CARE_PLAN_FREQUENCY_KINDS', () => {
  it('lists the structured timing options in the API order', () => {
    expect(CARE_PLAN_FREQUENCY_KINDS).toEqual([
      'ONCE_PER_SHIFT',
      'AT_SHIFT_START',
      'AT_SHIFT_END',
      'DAILY',
      'WEEKLY',
      'EVERY_X_DAYS',
      'EVERY_N_HOURS',
      'N_TIMES_PER_DAY'
    ]);
  });

  it('knows only those values', () => {
    expect(isCarePlanFrequencyKind('EVERY_X_DAYS')).toBe(true);
    expect(isCarePlanFrequencyKind('every 3 days')).toBe(false);
    expect(isCarePlanFrequencyKind(undefined)).toBe(false);
  });
});

describe('validateCarePlanTiming', () => {
  it('rejects free-text timing', () => {
    expect(validateCarePlanTiming({ frequencyKind: 'twice a week' })).toBe(
      'unsupportedKind'
    );
  });

  it('treats a missing kind as every shift', () => {
    expect(validateCarePlanTiming({})).toBeNull();
    expect(validateCarePlanTiming({ frequencyKind: 'AT_SHIFT_END' })).toBeNull();
  });

  it('requires a whole number of days (1-365) for EVERY_X_DAYS', () => {
    const kind = 'EVERY_X_DAYS';
    expect(validateCarePlanTiming({ frequencyKind: kind })).toBe(
      'intervalDaysRequired'
    );
    expect(
      validateCarePlanTiming({ frequencyKind: kind, intervalDays: 0 })
    ).toBe('intervalDaysRequired');
    expect(
      validateCarePlanTiming({ frequencyKind: kind, intervalDays: 2.5 })
    ).toBe('intervalDaysRequired');
    expect(
      validateCarePlanTiming({ frequencyKind: kind, intervalDays: 366 })
    ).toBe('intervalDaysRequired');
    expect(
      validateCarePlanTiming({ frequencyKind: kind, intervalDays: 3 })
    ).toBeNull();
  });

  it('accepts WEEKLY with no day or a day 0-6', () => {
    expect(validateCarePlanTiming({ frequencyKind: 'WEEKLY' })).toBeNull();
    expect(
      validateCarePlanTiming({ frequencyKind: 'WEEKLY', dayOfWeek: 6 })
    ).toBeNull();
    expect(
      validateCarePlanTiming({ frequencyKind: 'WEEKLY', dayOfWeek: 7 })
    ).toBe('dayOfWeekInvalid');
  });

  it('requires the hours / times for the existing repeat kinds', () => {
    expect(validateCarePlanTiming({ frequencyKind: 'EVERY_N_HOURS' })).toBe(
      'intervalHoursRequired'
    );
    expect(validateCarePlanTiming({ frequencyKind: 'N_TIMES_PER_DAY' })).toBe(
      'timesPerDayRequired'
    );
    expect(
      validateCarePlanTiming({ frequencyKind: 'EVERY_N_HOURS', intervalHours: 4 })
    ).toBeNull();
  });
});

describe('timingParamsForKind', () => {
  const all = { intervalHours: 4, timesPerDay: 2, intervalDays: 3, dayOfWeek: 1 };

  it('keeps only the settings of the chosen kind', () => {
    expect(timingParamsForKind('EVERY_X_DAYS', all)).toEqual({
      intervalHours: undefined,
      timesPerDay: undefined,
      intervalDays: 3,
      dayOfWeek: undefined
    });
    expect(timingParamsForKind('WEEKLY', all)).toEqual({
      intervalHours: undefined,
      timesPerDay: undefined,
      intervalDays: undefined,
      dayOfWeek: 1
    });
    expect(timingParamsForKind('AT_SHIFT_START', all)).toEqual({
      intervalHours: undefined,
      timesPerDay: undefined,
      intervalDays: undefined,
      dayOfWeek: undefined
    });
  });
});

describe('applyLegacyCarePlanTiming', () => {
  it('derives structured timing from recognised free text', () => {
    expect(applyLegacyCarePlanTiming({ frequency: 'Every 3 days' })).toMatchObject(
      { frequencyKind: 'EVERY_X_DAYS', intervalDays: 3 }
    );
    expect(
      applyLegacyCarePlanTiming({ frequency: 'every 900 days' })
    ).toMatchObject({ frequencyKind: 'EVERY_X_DAYS', intervalDays: 365 });
    expect(
      applyLegacyCarePlanTiming({
        frequencyKind: 'ONCE_PER_SHIFT',
        frequency: 'At shift start'
      })
    ).toMatchObject({ frequencyKind: 'AT_SHIFT_START' });
    expect(
      applyLegacyCarePlanTiming({ frequency: 'end of shift' })
    ).toMatchObject({ frequencyKind: 'AT_SHIFT_END' });
  });

  it('keeps a specific structured kind and unknown text as-is', () => {
    const weekly = { frequencyKind: 'WEEKLY', frequency: 'every 2 days' };
    expect(applyLegacyCarePlanTiming(weekly)).toBe(weekly);
    const unknown = { frequency: 'when needed' };
    expect(applyLegacyCarePlanTiming(unknown)).toBe(unknown);
  });
});

describe('parseTimingNumber', () => {
  it('reads numbers and leaves blanks / text undefined', () => {
    expect(parseTimingNumber(' 7 ')).toBe(7);
    expect(parseTimingNumber('2.5')).toBe(2.5);
    expect(parseTimingNumber('')).toBeUndefined();
    expect(parseTimingNumber('abc')).toBeUndefined();
  });
});
