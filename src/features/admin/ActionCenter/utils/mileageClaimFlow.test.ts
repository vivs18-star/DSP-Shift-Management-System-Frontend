import { describe, expect, it } from 'vitest';

import {
  getMileageClaimVisitId,
  isMileageClaimAlert
} from './mileageClaimFlow';

import type { ActionItem } from '../api/types';

const baseItem = {
  id: 'alert-1',
  type: 'ALERT',
  alertType: 'MILEAGE_CLAIM_SUBMITTED',
  status: 'PENDING',
  visitId: 'visit-1',
  context: {
    visitId: 'visit-1',
    mileageAmount: 12,
    mileageDestinations: 'Grocery store',
    mileageSupportedNeed: 'Community outing'
  }
} as unknown as ActionItem;

describe('mileageClaimFlow', () => {
  it('identifies mileage claim items awaiting a decision', () => {
    expect(isMileageClaimAlert(baseItem)).toBe(true);
    expect(
      isMileageClaimAlert({ ...baseItem, status: 'ACKNOWLEDGED' } as ActionItem)
    ).toBe(true);
    // Mileage review lives in the Tasks tab, so TASK rows must qualify too.
    expect(
      isMileageClaimAlert({ ...baseItem, type: 'TASK' } as ActionItem)
    ).toBe(true);
  });

  it('ignores mileage claim alerts that were already decided', () => {
    expect(
      isMileageClaimAlert({ ...baseItem, status: 'COMPLETED' } as ActionItem)
    ).toBe(false);
    expect(
      isMileageClaimAlert({ ...baseItem, status: 'APPROVED' } as ActionItem)
    ).toBe(false);
    expect(
      isMileageClaimAlert({ ...baseItem, status: 'REJECTED' } as ActionItem)
    ).toBe(false);
  });

  it('reads visit id from alert context', () => {
    expect(getMileageClaimVisitId(baseItem)).toBe('visit-1');
    expect(
      getMileageClaimVisitId({
        ...baseItem,
        visitId: undefined,
        context: { visitId: 'visit-2' }
      } as unknown as ActionItem)
    ).toBe('visit-2');
  });
});
