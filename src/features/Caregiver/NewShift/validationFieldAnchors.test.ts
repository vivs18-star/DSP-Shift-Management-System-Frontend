// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getValidationFieldAnchorElement,
  scrollAnchorIntoView,
  scrollValidationFieldIntoView
} from './validationFieldAnchors';

const CHECKLIST_NOTE_ANCHORS = [
  ['clientPresentNote', 'shift-clientPresentNote'],
  ['medicationReviewedNote', 'shift-medicationReviewedNote'],
  ['followUpNote', 'shift-followUpNote'],
  ['safetyCheckNote', 'shift-safetyCheckNote']
] as const;

afterEach(() => {
  document.body.replaceChildren();
});

describe('getValidationFieldAnchorElement', () => {
  it.each(CHECKLIST_NOTE_ANCHORS)(
    'resolves %s to the main-form page anchor %s',
    (fieldKey, anchorId) => {
      const anchor = document.createElement('input');
      anchor.id = anchorId;
      document.body.append(anchor);

      expect(getValidationFieldAnchorElement(fieldKey)).toBe(anchor);
    }
  );
});

function createAnchor(id: string, rect: Partial<DOMRect>): HTMLElement {
  const anchor = document.createElement('div');
  anchor.id = id;
  anchor.scrollIntoView = vi.fn();
  anchor.getBoundingClientRect = () =>
    ({ top: 0, bottom: 0, height: 0, ...rect }) as DOMRect;
  document.body.append(anchor);
  return anchor;
}

describe('anchor scrolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.innerHeight = 800;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
      Number(setTimeout(() => cb(0), 16))
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('waits for an anchor that mounts a frame late', () => {
    scrollValidationFieldIntoView('notes');
    const anchor = createAnchor('notes-field', {
      top: 100,
      bottom: 400,
      height: 300
    });

    vi.advanceTimersByTime(32);

    expect(anchor.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('scrolls again while later layout keeps the anchor out of view', () => {
    const anchor = createAnchor('shift-care-plan-checklist', {
      top: 1200,
      bottom: 1500,
      height: 300
    });

    scrollAnchorIntoView('shift-care-plan-checklist');
    vi.advanceTimersByTime(1000);

    expect(anchor.scrollIntoView).toHaveBeenCalledTimes(5);
  });

  it('stops correcting once the anchor is visible above the clock-out dock', () => {
    const anchor = createAnchor('shift-care-plan-checklist', {
      top: 200,
      bottom: 500,
      height: 300
    });

    scrollAnchorIntoView('shift-care-plan-checklist');
    vi.advanceTimersByTime(1000);

    expect(anchor.scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
