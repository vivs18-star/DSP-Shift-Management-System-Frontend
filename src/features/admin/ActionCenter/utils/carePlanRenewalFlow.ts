import { ROUTES } from '@constant/routesPath';

import type { ActionItem } from '../api/types';
import type { NavigateFunction } from 'react-router-dom';

const PENDING_CARE_PLAN_RENEWAL_KEY = 'pending-care-plan-renewal';

export interface PendingCarePlanRenewal {
  templateId: string;
  actionItemId: string;
  startedAt: string;
}

export function isCarePlanRenewalTask(item: ActionItem): boolean {
  return (
    item.alertType === 'CARE_PLAN_RENEWAL_DUE' &&
    (item.status === 'PENDING' || item.status === 'ACKNOWLEDGED')
  );
}

export function getRenewalTemplateId(item: ActionItem): string | undefined {
  if (item.alertType !== 'CARE_PLAN_RENEWAL_DUE') return undefined;
  const templateId = item.context?.templateId;
  return typeof templateId === 'string' && templateId.length > 0
    ? templateId
    : undefined;
}

export function isRenewalInProgress(item: ActionItem): boolean {
  return item.context?.renewalInProgress === true;
}

export function storePendingCarePlanRenewal(
  templateId: string,
  actionItemId: string
): void {
  const payload: PendingCarePlanRenewal = {
    templateId,
    actionItemId,
    startedAt: new Date().toISOString()
  };
  sessionStorage.setItem(
    PENDING_CARE_PLAN_RENEWAL_KEY,
    JSON.stringify(payload)
  );
}

export function getPendingCarePlanRenewal(
  templateId: string
): PendingCarePlanRenewal | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CARE_PLAN_RENEWAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingCarePlanRenewal;
    if (parsed.templateId !== templateId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingCarePlanRenewal(): void {
  sessionStorage.removeItem(PENDING_CARE_PLAN_RENEWAL_KEY);
}

export function navigateToRenewCarePlan(
  navigate: NavigateFunction,
  params: { templateId: string; actionItemId: string }
): void {
  storePendingCarePlanRenewal(params.templateId, params.actionItemId);
  navigate(ROUTES.ADMIN_FORM_BUILDER.path, {
    state: {
      templateId: params.templateId,
      renewalActionItemId: params.actionItemId
    }
  });
}
