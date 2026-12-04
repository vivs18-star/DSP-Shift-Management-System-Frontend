import type { ActionItem } from '../api/types';

/** Statuses that mean an admin already decided on the claim. */
const RESOLVED_STATUSES = ['APPROVED', 'REJECTED', 'COMPLETED'];

export function isMileageClaimItem(item: ActionItem): boolean {
  return item.alertType === 'MILEAGE_CLAIM_SUBMITTED';
}

export function isMileageClaimAlert(item: ActionItem): boolean {
  return (
    isMileageClaimItem(item) && !RESOLVED_STATUSES.includes(String(item.status))
  );
}

export function getMileageClaimVisitId(item: ActionItem): string | null {
  const visitId = item.visitId ?? item.context?.visitId;
  return typeof visitId === 'string' && visitId.trim() ? visitId.trim() : null;
}

export function getMileageClaimContext(item: ActionItem): {
  mileageAmount?: number | string;
  mileageDestinations?: string;
  mileageSupportedNeed?: string;
} {
  return {
    mileageAmount: item.context?.mileageAmount,
    mileageDestinations: item.context?.mileageDestinations,
    mileageSupportedNeed: item.context?.mileageSupportedNeed
  };
}
