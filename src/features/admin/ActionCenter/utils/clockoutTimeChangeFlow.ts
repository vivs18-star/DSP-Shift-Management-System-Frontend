import type { ActionItem } from '../api/types';

export type ClockoutTimeChangeContext = {
  adjustmentRequestId: string;
  visitId?: string | null;
  currentEndedAt: string | null;
  requestedEndedAt: string | null;
  timeChangeReason: string | null;
};

export function isClockoutTimeChangeTask(item: ActionItem): boolean {
  return (
    item.type === 'TASK' &&
    item.alertType === 'CLOCKOUT_TIME_CHANGE_REQUEST' &&
    item.status === 'PENDING'
  );
}

export function getClockoutTimeChangeRequestId(
  item: ActionItem
): string | null {
  const id = item.context?.adjustmentRequestId;
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}

export function getClockoutTimeChangeContext(
  item: ActionItem
): ClockoutTimeChangeContext {
  const ctx = item.context ?? {};
  return {
    adjustmentRequestId: getClockoutTimeChangeRequestId(item) ?? '',
    visitId:
      typeof ctx.visitId === 'string' ? ctx.visitId : (item.visitId ?? null),
    currentEndedAt:
      typeof ctx.currentEndedAt === 'string' ? ctx.currentEndedAt : null,
    requestedEndedAt:
      typeof ctx.requestedEndedAt === 'string' ? ctx.requestedEndedAt : null,
    timeChangeReason:
      typeof ctx.timeChangeReason === 'string' ? ctx.timeChangeReason : null
  };
}
