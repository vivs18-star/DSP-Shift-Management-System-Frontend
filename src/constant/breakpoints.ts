/** Matches Tailwind `xl` and Layout sidebar desktop threshold. */
export const DESKTOP_MIN_WIDTH = 1280;

export const BREAKPOINTS = {
  mobile: 639,
  mobileHorizontal: 767,
  tablet: 1023,
  desktop: DESKTOP_MIN_WIDTH
} as const;
