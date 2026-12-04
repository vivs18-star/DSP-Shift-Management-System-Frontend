import { describe, expect, it } from 'vitest';

import { toDailySeries } from './pivot';

import type { DailyAreaPoint, DailyStatusPoint } from '../types';

describe('toDailySeries', () => {
  it('zero-fills missing day and area combos and sorts days', () => {
    const points: DailyAreaPoint[] = [
      { day: '2026-01-03', featureArea: 'Shift AI', totalTokens: 100 },
      { day: '2026-01-01', featureArea: 'Help chat', totalTokens: 50 },
      { day: '2026-01-01', featureArea: 'Shift AI', totalTokens: 25 }
    ];

    const { categories, series } = toDailySeries(points, 'totalTokens');

    expect(categories).toEqual(['2026-01-01', '2026-01-03']);

    const helpChat = series.find((s) => s.name === 'Help chat');
    const shiftAi = series.find((s) => s.name === 'Shift AI');

    expect(helpChat?.data).toEqual([50, 0]);
    expect(shiftAi?.data).toEqual([25, 100]);
  });

  it('pivots daily status calls', () => {
    const points: DailyStatusPoint[] = [
      { day: '2026-01-02', status: 'success', calls: 3 },
      { day: '2026-01-01', status: 'failure', calls: 1 }
    ];

    const { categories, series } = toDailySeries(points, 'calls');

    expect(categories).toEqual(['2026-01-01', '2026-01-02']);
    expect(series.find((s) => s.name === 'success')?.data).toEqual([0, 3]);
    expect(series.find((s) => s.name === 'failure')?.data).toEqual([1, 0]);
  });
});
