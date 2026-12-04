import { describe, expect, it } from 'vitest';

import {
  COACH_POPUP_BOTTOM_CLEARANCE,
  COACH_POPUP_GAP,
  COACH_POPUP_MARGIN,
  clampCoachPopupTop,
  getCoachPopupPosition,
  getMobileCoachPopupPosition,
  toCoachPopupTopCss
} from './coachPopupPosition';

const viewport = { width: 1280, height: 700 };

describe('coach popup placement (#1092: Continue pill cut off at the bottom)', () => {
  it('keeps the bottom of a tall popup inside the viewport next to a low target', () => {
    const popupHeight = 240;
    const position = getCoachPopupPosition(
      { top: 660, left: 40, width: 120, height: 32 },
      viewport,
      popupHeight
    );

    expect(position.arrowSide).toBe('left');
    expect(position.top).toBeDefined();
    expect((position.top ?? 0) + popupHeight).toBeLessThanOrEqual(
      viewport.height - COACH_POPUP_BOTTOM_CLEARANCE
    );
  });

  it('flips above a wide target near the bottom using the measured height', () => {
    const popupHeight = 220;
    const rect = { top: 560, left: 100, width: 400, height: 40 };
    const position = getCoachPopupPosition(rect, viewport, popupHeight);

    expect(position.arrowSide).toBe('bottom');
    expect(position.top).toBe(rect.top - popupHeight - COACH_POPUP_GAP);
    expect((position.top ?? 0) + popupHeight).toBeLessThanOrEqual(
      viewport.height - COACH_POPUP_BOTTOM_CLEARANCE
    );
  });

  it('places below a wide target when there is room', () => {
    const rect = { top: 100, left: 100, width: 400, height: 40 };
    const position = getCoachPopupPosition(rect, viewport, 180);

    expect(position.arrowSide).toBe('top');
    expect(position.top).toBe(rect.top + rect.height + COACH_POPUP_GAP);
  });

  it('never goes above the top margin on very short screens', () => {
    expect(clampCoachPopupTop(400, 600, 300)).toBe(COACH_POPUP_MARGIN);
  });

  it('subtracts the safe-area inset from the bottom limit in CSS', () => {
    const css = toCoachPopupTopCss(120, 200);
    expect(css).toContain('env(safe-area-inset-bottom, 0px)');
    expect(css).toContain(`${200 + COACH_POPUP_BOTTOM_CLEARANCE}px`);
    expect(css).toContain('120px');
  });

  it('docks the phone popup above the home indicator', () => {
    const { style, placement } = getMobileCoachPopupPosition();
    expect(placement).toBe('dock-bottom');
    expect(style.top).toBe('auto');
    expect(String(style.bottom)).toContain('env(safe-area-inset-bottom, 0px)');
    expect(String(style.bottom)).toContain(`${COACH_POPUP_BOTTOM_CLEARANCE}px`);
  });

  it('keeps the phone popup docked at the bottom when the target is above it', () => {
    const position = getMobileCoachPopupPosition(
      { top: 120, left: 20, width: 200, height: 40 },
      { width: 390, height: 600 },
      200
    );
    expect(position.placement).toBe('dock-bottom');
    expect(position.style.top).toBe('auto');
  });

  it('flips the phone popup to the top when the target is near the bottom of a short screen', () => {
    const viewportShort = { width: 390, height: 500 };
    const popupHeight = 200;
    const rect = { top: 420, left: 20, width: 300, height: 44 };
    const position = getMobileCoachPopupPosition(rect, viewportShort, popupHeight);

    expect(position.placement).toBe('dock-top');
    expect(position.style.bottom).toBe('auto');
    expect(String(position.style.top)).toContain('env(safe-area-inset-top, 0px)');
    // The whole popup (with its "Click …" line) ends above the target.
    expect((position.top ?? 0) + popupHeight).toBeLessThanOrEqual(rect.top);
  });

  it('stays docked at the bottom when there is even less room above the target', () => {
    const position = getMobileCoachPopupPosition(
      { top: 40, left: 20, width: 300, height: 380 },
      { width: 390, height: 500 },
      200
    );
    expect(position.placement).toBe('dock-bottom');
  });

  it('reports the desktop placement for the flip', () => {
    expect(
      getCoachPopupPosition(
        { top: 560, left: 100, width: 400, height: 40 },
        viewport,
        220
      ).placement
    ).toBe('above');
    expect(
      getCoachPopupPosition(
        { top: 100, left: 100, width: 400, height: 40 },
        viewport,
        180
      ).placement
    ).toBe('below');
  });

  it('flips above on a ~500px tall window and stays fully visible', () => {
    const shortViewport = { width: 1024, height: 500 };
    const popupHeight = 190;
    const rect = { top: 380, left: 80, width: 420, height: 48 };
    const position = getCoachPopupPosition(rect, shortViewport, popupHeight);

    expect(position.placement).toBe('above');
    expect(position.top).toBeGreaterThanOrEqual(COACH_POPUP_MARGIN);
    expect((position.top ?? 0) + popupHeight).toBeLessThanOrEqual(
      rect.top - COACH_POPUP_GAP
    );
  });
});
