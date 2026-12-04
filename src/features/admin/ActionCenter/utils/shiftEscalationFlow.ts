import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';

import type { ActionItem } from '../api/types';

export const APPROVE_REJECT_SHIFT_ACTION = 'APPROVE_REJECT_SHIFT';

const SHIFT_REVIEW_STATUSES = new Set<ActionItem['status']>([
  'PENDING',
  'OPEN'
]);

export interface ShiftDetailModalParams {
  dspId: string;
  visitId: string;
  dspName: string;
}

function hasShiftReviewStatus(item: ActionItem): boolean {
  return SHIFT_REVIEW_STATUSES.has(item.status);
}

/** Admin portal roles allowed to open completed shift review from Action Center. */
export function isShiftReviewAdminRole(
  roleSlug: string | undefined | null
): boolean {
  if (!roleSlug) return false;
  const normalized = effectiveAdminPortalRoleSlug(roleSlug);
  return normalized === USER_ROLE.ADMIN || normalized === USER_ROLE.SUPERADMIN;
}

export function isApproveRejectShiftTask(item: ActionItem): boolean {
  return (
    item.type === 'TASK' &&
    item.context?.actionType === APPROVE_REJECT_SHIFT_ACTION &&
    hasShiftReviewStatus(item) &&
    Boolean(item.visitId && item.dspId)
  );
}

/** Alerts tied to shift documentation the admin should review before acknowledging. */
export function isShiftSourceReviewAlert(item: ActionItem): boolean {
  if (item.type !== 'ALERT' || !item.alertType) return false;
  return (
    item.alertType === 'NEW_BEHAVIOR_PRESENTED' ||
    item.alertType === 'INCIDENT_KEYWORD_DETECTED' ||
    item.alertType === 'MANUAL_INCIDENT_REPORTED' ||
    item.alertType === 'AI_INCIDENT_DETECTED'
  );
}

export function getShiftDetailsModalLabelKey(item: ActionItem): string {
  return isShiftSourceReviewAlert(item)
    ? 'actionItem.modal.goToShift'
    : 'actionItem.modal.showDetails';
}

export function getShiftDetailsCardLabelKey(item: ActionItem): string {
  return isShiftSourceReviewAlert(item)
    ? 'actionItem.card.goToShift'
    : 'actionItem.card.details';
}

/**
 * Some alerts deep-link straight into shift review; source-review alerts keep
 * the Action Center modal open so details can be read first.
 */
export function shouldOpenShiftDetailsDirectlyFromDeepLink(
  item: ActionItem
): boolean {
  return canShowShiftDetails(item) && !isShiftSourceReviewAlert(item);
}

/** Action items that open completed shift detail review (approve/reject). */
export function canShowShiftDetails(item: ActionItem): boolean {
  if (!hasShiftReviewStatus(item) || !item.visitId || !item.dspId) {
    return false;
  }

  if (isApproveRejectShiftTask(item)) {
    return true;
  }

  return (
    item.type === 'ALERT' &&
    (item.alertType === 'SHIFT_DOCUMENTATION_INCOMPLETE' ||
      item.alertType === 'SHIFT_FORM_SUBMISSION' ||
      isShiftSourceReviewAlert(item))
  );
}

export function getShiftModalParamsFromTask(
  item: ActionItem
): ShiftDetailModalParams | null {
  if (!item.visitId || !item.dspId) return null;
  const dspName = item.dsp
    ? `${item.dsp.firstName ?? ''} ${item.dsp.lastName ?? ''}`.trim()
    : '';
  return {
    dspId: item.dspId,
    visitId: item.visitId,
    dspName: dspName || 'DSP'
  };
}
