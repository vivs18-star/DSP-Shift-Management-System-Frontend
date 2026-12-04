import { describe, expect, it } from 'vitest';

import {
  buildSubmitTimes,
  isOvernightTimeWindow,
  isZeroLengthTimeWindow
} from './scheduleFormHelpers';

describe('overnight schedule time windows', () => {
  it('treats an end time before the start time as ending the next day', () => {
    expect(isOvernightTimeWindow('22:00', '06:00')).toBe(true);
    expect(isOvernightTimeWindow('08:00', '16:00')).toBe(false);
    expect(isOvernightTimeWindow('8:30', '08:15')).toBe(true);
  });

  it('flags identical times as a zero-length shift', () => {
    expect(isZeroLengthTimeWindow('09:00', '09:00')).toBe(true);
    expect(isZeroLengthTimeWindow('22:00', '06:00')).toBe(false);
  });

  it('keeps overnight times as HH:mm in the submit payload', () => {
    expect(buildSubmitTimes('22:00', '6:00')).toEqual({
      startTime: '22:00',
      endTime: '06:00'
    });
  });
});
