/** DSP mobile bottom nav: raised icons + labels + optional scroll track. */
export const DSP_PHONE_BOTTOM_NAV_HEIGHT_PX = 120;
export const DSP_PHONE_BOTTOM_NAV_HEIGHT_REM = '7.5rem';

/**
 * Tailwind class for main scroll padding above the fixed DSP bottom nav.
 * Keep in sync with `DSP_PHONE_BOTTOM_NAV_HEIGHT_REM`.
 */
export const DSP_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS =
  'dsp-mobile-scroll-padding';

/** Admin mobile bottom nav: icon + label tabs (pt-2 + min-h-14 + label + pb). */
export const ADMIN_PHONE_BOTTOM_NAV_HEIGHT_REM = '5.5rem';

/** Buffer below list footers so wrapped pagination rows clear the fixed nav. */
export const ADMIN_PHONE_BOTTOM_NAV_SCROLL_BUFFER_REM = '2rem';

/** Inline / CSS scroll padding for admin phone layouts (nav height + footer buffer + safe area). */
export const adminPhoneBottomNavScrollPadding = () =>
  `calc(${ADMIN_PHONE_BOTTOM_NAV_HEIGHT_REM} + ${ADMIN_PHONE_BOTTOM_NAV_SCROLL_BUFFER_REM} + env(safe-area-inset-bottom, 0px))`;

export const dspPhoneBottomNavScrollPadding = () =>
  `calc(${DSP_PHONE_BOTTOM_NAV_HEIGHT_REM} + env(safe-area-inset-bottom, 0px))`;

/**
 * Tailwind class for main scroll padding above the fixed admin bottom nav.
 * Includes extra space so pagination footers stay fully visible on phone/PWA.
 */
export const ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS =
  'admin-mobile-scroll-padding';
