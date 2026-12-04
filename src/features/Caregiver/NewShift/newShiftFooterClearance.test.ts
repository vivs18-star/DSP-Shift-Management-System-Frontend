import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');
const layoutSource = readFileSync(
  new URL('../../../components/Layout/index.tsx', import.meta.url),
  'utf8'
);
const fabSource = readFileSync(
  new URL(
    '../../help-chat/hooks/useDraggableFabPosition.ts',
    import.meta.url
  ),
  'utf8'
);

const pageRootSource = source.slice(
  source.indexOf('if (isRedirectingToQueued) {'),
  source.indexOf('<ShiftSubmittingOverlay')
);

describe('New Shift page action footer clearance (#1093)', () => {
  it('still renders inside a layout scroll area that lets children shrink', () => {
    // Guard on the premise of the fix: if the layout stops forcing
    // `min-h-0` on its children, the page no longer needs `shrink-0`.
    expect(layoutSource).toContain('[&>*]:min-h-0');
  });

  it('keeps the page root from shrinking under the action footer', () => {
    expect(pageRootSource).toMatch(
      /isModalPresentation\s*\?\s*'min-h-0 flex-1 overflow-hidden'/
    );
    expect(pageRootSource).toContain(
      "clsx('shrink-0 gap-5', NEW_SHIFT_PAGE_BOTTOM_CLEARANCE_CLASS)"
    );
    expect(pageRootSource).not.toContain(
      "isModalPresentation ? 'min-h-0 flex-1 overflow-hidden' : 'gap-5 pb-6'"
    );
  });

  it('pads the page so the last buttons scroll clear of the phone chat FAB', () => {
    expect(source).toContain(
      "const NEW_SHIFT_PAGE_BOTTOM_CLEARANCE_CLASS = 'pb-24 md:pb-6'"
    );
    // FAB (56px) + its gap above the nav (8px) must fit in pb-24 (96px).
    expect(fabSource).toContain('export const FAB_SIZE_PX = 56');
    expect(fabSource).toContain('export const GAP_ABOVE_NAV_PX = 8');
    expect(56 + 8).toBeLessThanOrEqual(96);
  });
});
