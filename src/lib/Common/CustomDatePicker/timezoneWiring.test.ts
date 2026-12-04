import { readFileSync } from 'node:fs';

import { beforeEach, describe, expect, it } from 'vitest';

import { setPreferredTimezone } from '@/helper/preferredTimezone';

import { toPreferredTimezonePickerDate, toUtcIsoFromPickerDate } from './index';

describe('shared picker timezone wiring', () => {
  beforeEach(() => {
    setPreferredTimezone('America/Los_Angeles');
  });

  it('maps a UTC instant to preferred-zone wall-clock fields', () => {
    const pickerDate = toPreferredTimezonePickerDate(
      '2026-01-16T01:30:00.000Z'
    );

    expect({
      year: pickerDate.getFullYear(),
      month: pickerDate.getMonth(),
      date: pickerDate.getDate(),
      hours: pickerDate.getHours(),
      minutes: pickerDate.getMinutes()
    }).toEqual({
      year: 2026,
      month: 0,
      date: 15,
      hours: 17,
      minutes: 30
    });
  });

  it('maps picker wall-clock fields back to a UTC ISO instant', () => {
    const pickerDate = new Date(2026, 0, 15, 12, 30);

    expect(toUtcIsoFromPickerDate(pickerDate)).toBe('2026-01-15T20:30:00.000Z');
  });

  it('defaults TimeSelect and visit statistics to the preferred timezone', () => {
    const timeSelectSource = readFileSync(
      new URL('../TimeSelect/index.tsx', import.meta.url),
      'utf8'
    );
    const visitRepositorySource = readFileSync(
      new URL('../../../api/repositories/visit.ts', import.meta.url),
      'utf8'
    );

    expect(timeSelectSource).toContain('timezone = getPreferredTimezone()');
    expect(visitRepositorySource).not.toContain('moment.tz.guess()');
    expect(
      visitRepositorySource.match(/getPreferredTimezone\(\)/g)
    ).toHaveLength(2);
  });
});
