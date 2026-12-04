import { describe, expect, it } from 'vitest';

import { hasUsageChartData } from './usageChartData';

describe('hasUsageChartData', () => {
  it('returns false when categories or series are empty', () => {
    expect(hasUsageChartData([], [{ name: 'a', data: [1] }])).toBe(false);
    expect(hasUsageChartData(['2026-01-01'], [])).toBe(false);
  });

  it('returns false when every series point is zero', () => {
    expect(
      hasUsageChartData(
        ['2026-01-01'],
        [
          { name: 'a', data: [0, 0] },
          { name: 'b', data: [0] }
        ]
      )
    ).toBe(false);
  });

  it('returns true when any point is non-zero', () => {
    expect(
      hasUsageChartData(
        ['2026-01-01', '2026-01-02'],
        [{ name: 'a', data: [0, 3] }]
      )
    ).toBe(true);
  });
});
