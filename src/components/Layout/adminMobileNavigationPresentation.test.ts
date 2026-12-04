import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS,
  ADMIN_PHONE_BOTTOM_NAV_HEIGHT_REM
} from '@constant/mobileLayout';

const layoutSource = readFileSync(
  new URL('./index.tsx', import.meta.url),
  'utf8'
);
const bottomNavSource = readFileSync(
  new URL('../mobile/AdminMobileBottomNav.tsx', import.meta.url),
  'utf8'
);

describe('admin mobile navigation presentation', () => {
  it('reserves scroll padding above the fixed admin bottom nav with safe-area inset', () => {
    const indexCss = readFileSync(
      new URL('../../index.css', import.meta.url),
      'utf8'
    );

    expect(ADMIN_PHONE_BOTTOM_NAV_HEIGHT_REM).toBe('5.5rem');
    expect(ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS).toBe(
      'admin-mobile-scroll-padding'
    );
    expect(indexCss).toContain('.admin-mobile-scroll-padding');
    expect(indexCss).toContain('calc(5.5rem + 2rem + env(safe-area-inset-bottom');
    expect(layoutSource).toContain('adminPhoneBottomNavScrollPadding');
    expect(layoutSource).toContain('isPhoneLayout');
    expect(indexCss).toContain('env(safe-area-inset-bottom');
    expect(layoutSource).toContain('ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS');
    expect(layoutSource).not.toContain("isAdminPortal && 'pb-24");
  });

  it('shows the admin bottom nav only on phone widths', () => {
    expect(bottomNavSource).toContain('md:hidden');
  });
});
