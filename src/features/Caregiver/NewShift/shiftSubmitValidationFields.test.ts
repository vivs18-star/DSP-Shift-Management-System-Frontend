import { describe, expect, it } from 'vitest';

import {
  CLOCK_OUT_CONFIRM_VALIDATION_FIELDS,
  getClockOutConfirmValidationFields
} from './shiftSubmitValidationFields';

describe('getClockOutConfirmValidationFields', () => {
  it('returns base clock-out fields when mileage is not entered', () => {
    expect(getClockOutConfirmValidationFields(null)).toEqual(
      CLOCK_OUT_CONFIRM_VALIDATION_FIELDS
    );
    expect(getClockOutConfirmValidationFields(0)).toEqual(
      CLOCK_OUT_CONFIRM_VALIDATION_FIELDS
    );
  });

  it('includes mileage fields when mileage is entered', () => {
    expect(getClockOutConfirmValidationFields(12.5)).toEqual([
      'notes',
      'attestation',
      'attestationName',
      'signature',
      'mileageAmount',
      'mileageDestinations',
      'mileageSupportedNeed'
    ]);
  });

  it('includes Admin time reason when the shift has Admin time', () => {
    expect(getClockOutConfirmValidationFields(null, true)).toEqual([
      'notes',
      'attestation',
      'attestationName',
      'signature',
      'adminTimeReason'
    ]);
  });
});
