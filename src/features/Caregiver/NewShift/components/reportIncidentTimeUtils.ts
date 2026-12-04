import moment from 'moment-timezone';

import { getMomentLocale } from '@/helper/dateUtils';
import { getPreferredTimezone } from '@/helper/preferredTimezone';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// Match HH:mm or HH:mm:ss (browsers may include seconds)
const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

/** Parse time string and extract hours/minutes. */
const parseTimeValue = (
  timeValue: string
): { hours: number; minutes: number } | null => {
  const trimmed = timeValue.trim();
  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  return { hours, minutes };
};

/** Build an ISO timestamp from a calendar date + wall-clock time in the user's timezone. */
export const resolveIncidentOccurredAtIso = (
  dateYmd: string,
  timeValue: string,
  timezone = getPreferredTimezone()
): string => {
  const parsed = parseTimeValue(timeValue);
  const isValidDate = DATE_PATTERN.test(dateYmd);

  if (!isValidDate || !parsed) {
    return moment.tz(timezone).seconds(0).milliseconds(0).toISOString();
  }

  const { hours, minutes } = parsed;
  return moment
    .tz(
      `${dateYmd} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
      'YYYY-MM-DD HH:mm',
      timezone
    )
    .seconds(0)
    .milliseconds(0)
    .toISOString();
};

/** Format YYYY-MM-DD for the read-only date label. */
export const formatIncidentDateLabel = (
  dateYmd: string,
  timezone = getPreferredTimezone()
): string => {
  if (!DATE_PATTERN.test(dateYmd)) return '';
  return moment
    .tz(dateYmd, 'YYYY-MM-DD', timezone)
    .locale(getMomentLocale())
    .format('MMM DD, YYYY');
};
