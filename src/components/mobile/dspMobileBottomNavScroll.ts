export type ScrollThumbMetrics = {
  canScroll: boolean;
  widthPct: number;
  leftPct: number;
};

export const FULL_THUMB: ScrollThumbMetrics = {
  canScroll: false,
  widthPct: 100,
  leftPct: 0
};

export function getHorizontalScrollThumbMetrics(
  scrollWidth: number,
  clientWidth: number,
  scrollLeft: number
): ScrollThumbMetrics {
  const overflow = scrollWidth - clientWidth;
  if (overflow <= 2 || scrollWidth <= 0) {
    return FULL_THUMB;
  }

  const widthPct = Math.max(18, (clientWidth / scrollWidth) * 100);
  const leftPct = (Math.max(0, scrollLeft) / overflow) * (100 - widthPct);

  return { canScroll: true, widthPct, leftPct };
}
