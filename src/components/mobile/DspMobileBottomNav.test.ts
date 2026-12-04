import { describe, expect, it } from 'vitest';

import { getHorizontalScrollThumbMetrics } from './dspMobileBottomNavScroll';

describe('getHorizontalScrollThumbMetrics', () => {
  it('keeps a full-width thumb when content does not overflow', () => {
    expect(getHorizontalScrollThumbMetrics(390, 390, 0)).toEqual({
      canScroll: false,
      widthPct: 100,
      leftPct: 0
    });
  });

  it('sizes and offsets the thumb so the track stays visible while scrolling', () => {
    expect(getHorizontalScrollThumbMetrics(780, 390, 0)).toEqual({
      canScroll: true,
      widthPct: 50,
      leftPct: 0
    });
    expect(getHorizontalScrollThumbMetrics(780, 390, 390)).toEqual({
      canScroll: true,
      widthPct: 50,
      leftPct: 50
    });
  });
});
