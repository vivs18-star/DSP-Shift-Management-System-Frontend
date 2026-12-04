import type { ActionItem } from '../api/types';

/** Urgent blackout clock-in exception waiting for admin decision. */
export function isBlackoutExceptionAlert(item: ActionItem): boolean {
  return (
    item.type === 'ALERT' &&
    item.alertType === 'BLACKOUT_EXCEPTION_REQUEST' &&
    item.status === 'PENDING'
  );
}

export function getBlackoutExceptionRequestId(item: ActionItem): string | null {
  const id = item.context?.exceptionRequestId;
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}

export function getBlackoutExceptionResolveToken(
  item: ActionItem
): string | null {
  const token = item.context?.resolveToken;
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}
