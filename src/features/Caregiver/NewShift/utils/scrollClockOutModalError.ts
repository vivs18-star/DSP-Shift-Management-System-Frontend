import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';
import type { UseFormReturn } from 'react-hook-form';

/** Known field → element ids rendered inside Confirm Clock-Out. */
const CLOCK_OUT_FIELD_ANCHOR_IDS: Partial<
  Record<keyof NewShiftFormSchemaType, string>
> = {
  notes: 'clock-out-shift-summary',
  mileageAmount: 'clock-out-mileage-amount',
  mileageDestinations: 'clock-out-mileage-destinations',
  mileageSupportedNeed: 'clock-out-mileage-supported-need',
  attestation: 'clock-out-acknowledgement',
  attestationName: 'clock-out-acknowledgement',
  signature: 'clock-out-acknowledgement'
};

function focusWithin(element: HTMLElement): void {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLButtonElement ||
    element instanceof HTMLSelectElement ||
    element.hasAttribute('tabindex')
  ) {
    element.focus({ preventScroll: true });
    return;
  }

  const focusable = element.querySelector<HTMLElement>(
    'input:not([disabled]), textarea:not([disabled]), button:not([disabled]), select:not([disabled]), [tabindex]'
  );
  focusable?.focus({ preventScroll: true });
}

/**
 * Scroll the Confirm Clock-Out modal body to the first validation error.
 * Footer is outside `.modalBodyRG`, so window focus alone often leaves the
 * error below the fold.
 */
export function scrollClockOutModalErrorIntoView(
  methods: UseFormReturn<NewShiftFormSchemaType>,
  fieldOrder: (keyof NewShiftFormSchemaType)[]
): void {
  const modalRoot = document.querySelector<HTMLElement>(
    '[data-clock-out-modal]'
  );
  if (!modalRoot) return;

  let target: HTMLElement | null = null;

  for (const field of fieldOrder) {
    if (!methods.getFieldState(field).error) continue;
    const anchorId = CLOCK_OUT_FIELD_ANCHOR_IDS[field];
    if (anchorId) {
      target = document.getElementById(anchorId);
      if (target) break;
    }
  }

  if (!target) {
    target =
      modalRoot.querySelector<HTMLElement>('[data-clock-out-error="true"]') ??
      modalRoot.querySelector<HTMLElement>('[aria-invalid="true"]');
  }

  if (!target) return;

  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  focusWithin(target);
}
