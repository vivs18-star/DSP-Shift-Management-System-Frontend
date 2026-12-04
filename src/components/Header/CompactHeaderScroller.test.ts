import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const scrollerSource = readFileSync(
  new URL('./CompactHeaderScroller.tsx', import.meta.url),
  'utf8'
);
const shiftBarSource = readFileSync(
  new URL(
    '../../features/Caregiver/shared/DspActiveShiftHeaderBar.tsx',
    import.meta.url
  ),
  'utf8'
);

describe('CompactHeaderScroller', () => {
  it('exposes left/right arrows that smooth-scroll by whole header items', () => {
    expect(scrollerSource).toContain('Scroll header left');
    expect(scrollerSource).toContain('Scroll header right');
    expect(scrollerSource).toContain("behavior: 'smooth'");
    expect(scrollerSource).toContain('previousarrow');
    expect(scrollerSource).toContain('nextarrow');
    expect(scrollerSource).toContain('HEADER_SCROLL_ITEM_ATTR');
  });

  it('marks compact shift controls as individual scroll items', () => {
    expect(shiftBarSource).toMatch(/compact\s*\?\s*'contents'/);
    expect(
      shiftBarSource.match(/data-header-scroll-item=""/g)?.length
    ).toBeGreaterThanOrEqual(4);
  });
});
