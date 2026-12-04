import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';

/** Fields collected/re-validated inside the clock-out confirmation popup. */
export const CLOCK_OUT_CONFIRM_VALIDATION_FIELDS: (keyof NewShiftFormSchemaType)[] =
  ['notes', 'attestation', 'attestationName', 'signature'];

export const getClockOutConfirmValidationFields = (
  mileageAmount?: number | null,
  requireAdminReason = false
): (keyof NewShiftFormSchemaType)[] => {
  const fields: (keyof NewShiftFormSchemaType)[] = [
    ...CLOCK_OUT_CONFIRM_VALIDATION_FIELDS
  ];
  if (mileageAmount != null && Number(mileageAmount) > 0) {
    fields.push('mileageAmount', 'mileageDestinations', 'mileageSupportedNeed');
  }
  if (requireAdminReason) {
    fields.push('adminTimeReason');
  }
  return fields;
};

/**
 * Page-level fields that must pass before the clock-out popup opens.
 * Acknowledgement fields are excluded — they are only filled in the popup.
 */
export const CLOCK_OUT_PRECHECK_VALIDATION_FIELDS: (keyof NewShiftFormSchemaType)[] =
  ['scheduledStartAt', 'scheduledEndAt', 'notes', 'address', 'clientId'];

export const SHIFT_SUBMIT_VALIDATION_FIELDS: (keyof NewShiftFormSchemaType)[] =
  [
    'scheduledStartAt',
    'scheduledEndAt',
    ...CLOCK_OUT_CONFIRM_VALIDATION_FIELDS,
    'address',
    'clientId'
  ];
