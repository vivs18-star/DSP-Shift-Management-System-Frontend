import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';

export const VALIDATION_FIELD_ANCHOR_IDS: Partial<
  Record<keyof NewShiftFormSchemaType, string>
> = {
  scheduledStartAt: 'scheduled-start-field',
  scheduledEndAt: 'scheduled-end-field',
  startedAt: 'shift-started-field',
  endedAt: 'shift-ended-field',
  notes: 'notes-field',
  clientId: 'clientId',
  attestation: 'attestation-section',
  attestationName: 'attestation-section',
  signature: 'attestation-section',
  address: 'address',
  clientPresentNote: 'shift-clientPresentNote',
  medicationReviewedNote: 'shift-medicationReviewedNote',
  followUpNote: 'shift-followUpNote',
  safetyCheckNote: 'shift-safetyCheckNote'
};

export function getValidationFieldAnchorElement(
  fieldKey: string
): HTMLElement | null {
  const anchorId =
    VALIDATION_FIELD_ANCHOR_IDS[fieldKey as keyof NewShiftFormSchemaType];
  if (anchorId) {
    const byId = document.getElementById(anchorId);
    if (byId) return byId;
  }
  return (
    document.getElementById(fieldKey) ||
    document.getElementsByName(fieldKey)[0] ||
    (document.querySelector(`[name="${fieldKey}"]`) as HTMLElement | null)
  );
}

/** The fixed Clock Out dock overlays the bottom of the ongoing shift page
 *  (above the ~5.75rem DSP mobile bottom nav on phone). */
const SCROLL_BOTTOM_INSET_PX = 180;
const SCROLL_MIN_VISIBLE_PX = 120;
const SCROLL_SETTLE_DELAY_MS = 250;
const SCROLL_SETTLE_ATTEMPTS = 4;
const ANCHOR_MOUNT_ATTEMPTS = 5;

export function isAnchorInView(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const viewportBottom = window.innerHeight - SCROLL_BOTTOM_INSET_PX;
  const visibleHeight =
    Math.min(rect.bottom, viewportBottom) - Math.max(rect.top, 0);
  return visibleHeight >= Math.min(rect.height, SCROLL_MIN_VISIBLE_PX);
}

/**
 * Sections above the target (care supports checklist, photos) can finish laying
 * out after the scroll starts and push the target back out of view, so keep
 * correcting until it settles.
 */
export function scrollAnchorElementIntoView(
  element: HTMLElement,
  attemptsLeft = SCROLL_SETTLE_ATTEMPTS
): void {
  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (attemptsLeft <= 0) return;

  window.setTimeout(() => {
    if (!element.isConnected || isAnchorInView(element)) return;
    scrollAnchorElementIntoView(element, attemptsLeft - 1);
  }, SCROLL_SETTLE_DELAY_MS);
}

/**
 * Anchors can mount a frame or two late when validation runs right after a
 * route change (header clock-out), so retry the lookup briefly instead of
 * silently leaving the user where they were.
 */
export function scrollAnchorIntoView(
  elementId: string,
  attemptsLeft = ANCHOR_MOUNT_ATTEMPTS
): void {
  const element = document.getElementById(elementId);
  if (element) {
    scrollAnchorElementIntoView(element);
    return;
  }
  if (attemptsLeft <= 0) return;
  requestAnimationFrame(() =>
    scrollAnchorIntoView(elementId, attemptsLeft - 1)
  );
}

export function scrollValidationFieldIntoView(
  fieldKey: string,
  attemptsLeft = ANCHOR_MOUNT_ATTEMPTS
): void {
  const element = getValidationFieldAnchorElement(fieldKey);
  if (!element) {
    if (attemptsLeft <= 0) return;
    requestAnimationFrame(() =>
      scrollValidationFieldIntoView(fieldKey, attemptsLeft - 1)
    );
    return;
  }
  scrollAnchorElementIntoView(element);
}
