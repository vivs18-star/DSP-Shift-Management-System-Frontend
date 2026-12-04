import moment from 'moment-timezone';

import { getPreferredTimezone } from '@/helper/preferredTimezone';

/** Minimum selectable expiration as `datetime-local` value (browser-local wall clock for the preferred-TZ instant). */
export function getMinimumAnnouncementExpirationDatetimeLocal(
  now = moment()
): string {
  const minInstant = now.tz(getPreferredTimezone()).startOf('minute');
  return minInstant.local().format('YYYY-MM-DDTHH:mm');
}

export function isAnnouncementExpirationSelectable(
  datetimeLocalValue: string,
  now = moment()
): boolean {
  const trimmed = datetimeLocalValue.trim();
  if (!trimmed) return true;

  const selected = moment(trimmed, 'YYYY-MM-DDTHH:mm', true);
  if (!selected.isValid()) return false;

  const minInstant = now.tz(getPreferredTimezone()).startOf('minute');
  return selected.isSameOrAfter(minInstant);
}
