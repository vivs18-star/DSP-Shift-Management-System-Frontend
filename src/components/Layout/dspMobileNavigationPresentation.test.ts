import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const sidebarSource = readFileSync(
  new URL('../Sidebar/index.tsx', import.meta.url),
  'utf8'
);
const headerSource = readFileSync(
  new URL('../Header/index.tsx', import.meta.url),
  'utf8'
);
const bottomNavSource = readFileSync(
  new URL('../mobile/DspMobileBottomNav.tsx', import.meta.url),
  'utf8'
);

describe('DSP mobile navigation presentation', () => {
  it('uses no drawer only where the DSP bottom nav is visible', () => {
    expect(sidebarSource).toContain('const hideDspMobileDrawer =');
    expect(sidebarSource).toMatch(
      /isPhoneLayout && user\.role\?\.slug === USER_ROLE\.DSP/
    );
    expect(sidebarSource).toMatch(
      /if \(hideDspMobileDrawer\) \{\s*return null;\s*\}/
    );
    expect(sidebarSource).toContain('!hideDspMobileDrawer &&');
    expect(sidebarSource).toContain('if (isDrawerSidebar)');
    expect(sidebarSource).toContain('<MobileSidebar');
    expect(bottomNavSource).toContain('md:hidden');
  });

  it('hides only the DSP compact-header hamburger', () => {
    expect(headerSource).toContain(
      'const hideDspMobileMenu = isDsp && isPhoneLayout;'
    );
    expect(headerSource).toContain('{!hideDspMobileMenu ? (');
    expect(headerSource).toContain('name="mobiletoggle"');
    expect(headerSource).toMatch(
      /\{!hideDspMobileMenu \? \(\s*<Icon[\s\S]*?name="mobiletoggle"[\s\S]*?\) : null\}/
    );
  });

  it('keeps compact language switchers vertically aligned without a hover-label row', () => {
    expect(headerSource.match(/<LanguageSwitcher compact \/>/g)).toHaveLength(
      1
    );
    expect(headerSource).not.toContain(
      '<LanguageSwitcher compact showHoverLabel />'
    );
  });

  it('makes the compact TopBar trailing actions horizontally scrollable', () => {
    expect(headerSource).toContain('CompactHeaderScroller');
    expect(headerSource).toContain(
      'DspActiveShiftHeaderBar slot="trailing" compact'
    );
    // Desktop header trailing cluster scrolls horizontally and clips Y overflow.
    expect(headerSource).toContain(
      'ml-auto flex min-w-0 flex-1 flex-nowrap items-center justify-end gap-2 overflow-x-auto overflow-y-hidden'
    );
  });

  it('uses the shared shift TopBar on Action Center and hides compact page titles', () => {
    expect(headerSource).not.toContain('isActionCenterPage');
    expect(headerSource).not.toContain('action-center:toggle-filters');
    expect(headerSource).not.toContain("t('actionCenter')");
    const compactHeaderStart = headerSource.indexOf('if (isCompactHeader)');
    const desktopHeaderStart = headerSource.indexOf(
      '<div className="flex min-w-0 flex-nowrap items-center gap-2 px-3 py-1 sm:px-5',
      compactHeaderStart
    );
    const compactHeaderSource = headerSource.slice(
      compactHeaderStart,
      desktopHeaderStart
    );
    expect(compactHeaderStart).toBeGreaterThanOrEqual(0);
    expect(desktopHeaderStart).toBeGreaterThan(compactHeaderStart);
    expect(compactHeaderSource).not.toContain('pageTitle');
    expect(compactHeaderSource).toContain(
      'DspActiveShiftHeaderBar slot="trailing" compact'
    );
    // Desktop header still shows the page title.
    expect(headerSource).toMatch(
      /whitespace-nowrap text-\[18px\][\s\S]*?\{pageTitle\}/
    );
  });

  it('makes the DSP bottom nav horizontally scrollable with all web sidebar items', () => {
    expect(bottomNavSource).toContain('overflow-x-auto');
    expect(bottomNavSource).toContain('overflow-y-hidden');
    expect(bottomNavSource).toContain('overscroll-x-contain');
    expect(bottomNavSource).toContain('scrollbar-none');
    expect(bottomNavSource).toContain('dsp-bottom-nav-scroll-track');
    expect(bottomNavSource).toContain('getHorizontalScrollThumbMetrics');
    expect(bottomNavSource).toContain('dspMobileBottomNavScroll');
    expect(bottomNavSource).toContain('getMenuItemByRole(USER_ROLE.DSP)');
    expect(bottomNavSource).toContain('flattenSidebarMenuItems');
    expect(bottomNavSource).toContain('VISIBLE_NAV_SLOTS = 5');
    expect(bottomNavSource).toContain(
      'flex: `0 0 calc(100% / ${VISIBLE_NAV_SLOTS})`'
    );
    expect(bottomNavSource).not.toContain('grid-cols-5');
  });

  it('slides the active bottom-nav icon up with larger size-9 icons', () => {
    expect(bottomNavSource).toContain('-translate-y-2');
    expect(bottomNavSource).toContain('h-11');
    expect(bottomNavSource).toContain('h-7');
    expect(bottomNavSource).toMatch(
      /icon-wrapper size-9 shrink-0 stroke-current/
    );
  });
});
