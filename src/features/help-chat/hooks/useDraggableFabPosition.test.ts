import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('./useDraggableFabPosition.ts', import.meta.url),
  'utf8'
);

describe('draggable help-chat FAB default position', () => {
  it('raises the default only on phone widths matching the hidden bottom nav', () => {
    expect(source).toContain('BREAKPOINTS.mobileHorizontal');
    expect(source).toContain(
      'window.innerWidth <= BREAKPOINTS.mobileHorizontal'
    );
    expect(source).toContain('PHONE_BOTTOM_NAV_HEIGHT_PX');
    expect(source).toContain('GAP_ABOVE_NAV_PX');
    expect(source).toMatch(
      /bottomOffset = isPhoneViewport\(\)\s*\?\s*PHONE_BOTTOM_NAV_HEIGHT_PX \+ GAP_ABOVE_NAV_PX\s*:\s*EDGE_MARGIN_PX/
    );
    expect(source).not.toContain('DESKTOP_MIN_WIDTH');
  });

  it('keeps the original 16px desktop inset and recomputes it on resize until dragged', () => {
    expect(source).toContain('export const EDGE_MARGIN_PX = 16');
    expect(source).toContain('return getDefaultFabPosition();');
    expect(source).toContain('if (sessionFabPosition)');
  });
});
