import { describe, expect, it } from 'vitest';

import { LLM_USAGE_MAX_RANGE_DAYS, utcRangeDayCount } from './dateRange';

describe('utcRangeDayCount', () => {
  it('counts inclusive endDate like the API (default 7-day window)', () => {
    expect(utcRangeDayCount('2026-10-29', '2026-11-05')).toBe(8);
  });

  it('flags Aug–Nov spans over the 92-day cap', () => {
    expect(utcRangeDayCount('2028-08-01', '2028-11-05')).toBe(97);
    expect(utcRangeDayCount('2028-08-01', '2028-11-05')).toBeGreaterThan(
      LLM_USAGE_MAX_RANGE_DAYS
    );
  });
});
