import type { CSSProperties } from 'react';

/**
 * Placement of the DSP training coach popup (the yellow tour tooltip whose
 * last line is the "Click to Continue" / "Click …" pill).
 *
 * The popup must never be clipped by the bottom edge of the screen: it is
 * placed with its real (measured) height, keeps a bottom clearance plus the
 * device's safe-area inset (the iPhone home indicator in the mobile app's
 * WebView), and flips above the target when there is no room below.
 */

export type CoachTargetRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export type CoachViewport = {
  width: number;
  height: number;
};

export type CoachArrowSide = 'left' | 'right' | 'top' | 'bottom';

/**
 * Where the popup ended up relative to its target; rendered as
 * `data-placement` on the popup so the flip can be observed and tested.
 */
export type CoachPlacement =
  | 'side'
  | 'below'
  | 'above'
  | 'dock-bottom'
  | 'dock-top';

export type CoachPopupPosition = {
  style: CSSProperties;
  arrowSide: CoachArrowSide;
  placement: CoachPlacement;
  arrowOffsetX?: number;
  /** The top edge in px before the safe-area inset is applied by CSS. */
  top?: number;
};

export const COACH_POPUP_WIDTH = 340;
/** Used until the popup has been rendered and measured once. */
export const COACH_POPUP_FALLBACK_HEIGHT = 168;
export const COACH_POPUP_GAP = 16;
export const COACH_POPUP_MARGIN = 12;
/** Minimum space kept between the popup and the bottom edge. */
export const COACH_POPUP_BOTTOM_CLEARANCE = 16;
export const COACH_SAFE_AREA_BOTTOM = 'env(safe-area-inset-bottom, 0px)';
export const COACH_SAFE_AREA_TOP = 'env(safe-area-inset-top, 0px)';
/** Below this viewport width the popup is docked to the bottom of the screen. */
export const COACH_POPUP_MOBILE_BREAKPOINT = 768;

const normalizeHeight = (popupHeight: number) =>
  Number.isFinite(popupHeight) && popupHeight > 0
    ? popupHeight
    : COACH_POPUP_FALLBACK_HEIGHT;

/** Highest top (px) that keeps the popup's bottom inside the viewport. */
export const getCoachPopupMaxTop = (
  popupHeight: number,
  viewportHeight: number
) =>
  viewportHeight - normalizeHeight(popupHeight) - COACH_POPUP_BOTTOM_CLEARANCE;

/** Clamp a top position so the popup stays fully on screen (px only). */
export const clampCoachPopupTop = (
  top: number,
  popupHeight: number,
  viewportHeight: number
) =>
  Math.max(
    COACH_POPUP_MARGIN,
    Math.min(top, getCoachPopupMaxTop(popupHeight, viewportHeight))
  );

/**
 * CSS `top` for a fixed popup: the clamped px value, further limited so the
 * bottom also clears the safe-area inset, but never above the top margin.
 */
export const toCoachPopupTopCss = (top: number, popupHeight: number) =>
  `max(${COACH_POPUP_MARGIN}px, min(${top}px, calc(100% - ${
    normalizeHeight(popupHeight) + COACH_POPUP_BOTTOM_CLEARANCE
  }px - ${COACH_SAFE_AREA_BOTTOM})))`;

/**
 * Phones: docked above the bottom edge and the home indicator. When the
 * target sits in the strip the docked popup would cover (e.g. a button near
 * the bottom of a short screen), the popup flips and docks to the top edge
 * instead (below the notch / status bar safe area), so both the target and
 * the whole popup, including its last "Click …" line, stay visible.
 */
export const getMobileCoachPopupPosition = (
  rect?: CoachTargetRect,
  viewport?: CoachViewport,
  measuredPopupHeight: number = COACH_POPUP_FALLBACK_HEIGHT
): CoachPopupPosition => {
  const bottomDocked: CoachPopupPosition = {
    style: {
      left: '50%',
      transform: 'translateX(-50%)',
      top: 'auto',
      bottom: `calc(${COACH_POPUP_BOTTOM_CLEARANCE}px + ${COACH_SAFE_AREA_BOTTOM})`
    },
    arrowSide: 'top',
    placement: 'dock-bottom'
  };
  if (!rect || !viewport) return bottomDocked;

  const popupHeight = normalizeHeight(measuredPopupHeight);
  // Top edge of the bottom-docked popup, minus a gap to the target.
  const dockedTop =
    viewport.height -
    COACH_POPUP_BOTTOM_CLEARANCE -
    popupHeight -
    COACH_POPUP_GAP;
  const targetBottom = rect.top + rect.height;
  if (targetBottom <= dockedTop) return bottomDocked;

  // Room above the target for a top-docked popup.
  const spaceAbove = rect.top - COACH_POPUP_MARGIN - COACH_POPUP_GAP;
  const spaceBelow =
    viewport.height - targetBottom - COACH_POPUP_BOTTOM_CLEARANCE;
  if (spaceAbove < popupHeight && spaceAbove <= spaceBelow) return bottomDocked;

  return {
    style: {
      left: '50%',
      transform: 'translateX(-50%)',
      top: `calc(${COACH_POPUP_MARGIN}px + ${COACH_SAFE_AREA_TOP})`,
      bottom: 'auto'
    },
    arrowSide: 'bottom',
    placement: 'dock-top',
    top: COACH_POPUP_MARGIN
  };
};

/**
 * Place the coach popup near the target without covering the right-panel
 * Continue button. On lg+, the coach aside is a fixed 360px column on the right.
 */
export const getCoachPopupPosition = (
  rect: CoachTargetRect,
  viewport: CoachViewport,
  measuredPopupHeight: number = COACH_POPUP_FALLBACK_HEIGHT
): CoachPopupPosition => {
  const popupHeight = normalizeHeight(measuredPopupHeight);
  const popupWidth = COACH_POPUP_WIDTH;
  const gap = COACH_POPUP_GAP;
  const margin = COACH_POPUP_MARGIN;
  const rightPanelReserve = viewport.width >= 1024 ? 360 + 24 + 32 : 0;
  const maxLeft = viewport.width - rightPanelReserve - popupWidth - margin;

  const targetCenterY = rect.top + rect.height / 2;
  const preferredRight = rect.left + rect.width + gap;
  const preferredLeft = rect.left - popupWidth - gap;
  const isWideTarget = rect.width >= 280;

  const place = (
    rawTop: number,
    left: number,
    arrowSide: CoachArrowSide,
    placement: CoachPlacement,
    arrowOffsetX?: number
  ): CoachPopupPosition => {
    const top = clampCoachPopupTop(rawTop, popupHeight, viewport.height);
    return {
      style: { top: toCoachPopupTopCss(top, popupHeight), left },
      arrowSide,
      placement,
      arrowOffsetX,
      top
    };
  };

  if (!isWideTarget && preferredRight <= maxLeft) {
    return place(targetCenterY - popupHeight / 2, preferredRight, 'left', 'side');
  }

  if (!isWideTarget && preferredLeft >= margin && preferredLeft <= maxLeft) {
    return place(targetCenterY - popupHeight / 2, preferredLeft, 'right', 'side');
  }

  const fallbackLeft = Math.max(
    margin,
    Math.min(rect.left + rect.width / 2 - popupWidth / 2, maxLeft)
  );
  const arrowOffsetX = Math.max(
    16,
    Math.min(rect.left + rect.width / 2 - fallbackLeft, popupWidth - 16)
  );

  const spaceBelow =
    viewport.height -
    (rect.top + rect.height) -
    COACH_POPUP_BOTTOM_CLEARANCE;
  const spaceAbove = rect.top - margin;
  const placeAbove = spaceBelow < popupHeight + gap && spaceAbove > spaceBelow;

  if (placeAbove) {
    return place(
      rect.top - popupHeight - gap,
      fallbackLeft,
      'bottom',
      'above',
      arrowOffsetX
    );
  }

  return place(
    rect.top + rect.height + gap,
    fallbackLeft,
    'top',
    'below',
    arrowOffsetX
  );
};
