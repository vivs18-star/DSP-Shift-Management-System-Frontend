import { afterEach, describe, expect, it, vi } from 'vitest';

import { setPreferredTimezone } from '@/helper/preferredTimezone';

import { uploadDateRangeFromPreset } from './uploadDateRangeFromPreset';

describe('Files upload date presets', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses preferred-zone day boundaries at a UTC rollover', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-23T06:30:00.000Z'));
    setPreferredTimezone('America/Los_Angeles');

    expect(uploadDateRangeFromPreset('today')).toEqual({
      uploadDateFrom: '2026-06-22T07:00:00.000Z',
      uploadDateTo: '2026-06-23T06:59:59.999Z'
    });
    expect(uploadDateRangeFromPreset('week')).toEqual({
      uploadDateFrom: '2026-06-21T07:00:00.000Z',
      uploadDateTo: '2026-06-28T06:59:59.999Z'
    });
    expect(uploadDateRangeFromPreset('month')).toEqual({
      uploadDateFrom: '2026-06-01T07:00:00.000Z',
      uploadDateTo: '2026-07-01T06:59:59.999Z'
    });
  });
});
