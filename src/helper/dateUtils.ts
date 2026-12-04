import moment from 'moment-timezone';
// @ts-expect-error Moment locale bundles do not publish type declarations.
import 'moment/locale/es.js';
// @ts-expect-error Moment locale bundles do not publish type declarations.
import 'moment/locale/ru.js';

import { CURATED_TIMEZONES } from '@/constants/displayPreferences';
import {
  DEFAULT_PREFERRED_LANGUAGE,
  normalizePreferredLanguage
} from '@/constants/preferredLanguage';
import i18n from '@/i18n';

import { getPreferredTimezone } from './preferredTimezone';

const getMomentLocale = (): string => normalizePreferredLanguage(i18n.language);

moment.locale(DEFAULT_PREFERRED_LANGUAGE);
i18n.on('languageChanged', (lng) => {
  moment.locale(normalizePreferredLanguage(lng));
});

export { getMomentLocale };

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isDateOnly = (dateString: string): boolean =>
  DATE_ONLY_PATTERN.test(dateString);

const localizedMoment = (dateString: string) =>
  (isDateOnly(dateString)
    ? moment(dateString, 'YYYY-MM-DD', true)
    : moment.utc(dateString).tz(getPreferredTimezone())
  ).locale(getMomentLocale());

/**
 * Format date to "MMM DD, YYYY" (e.g., "Jan 15, 2024")
 */
export const formatDate = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('MMM DD, YYYY');
};

/**
 * Format date to "MMM DD, YYYY HH:mm" (e.g., "Jan 15, 2024 14:30")
 */
export const formatDateTime = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('MMM DD, YYYY HH:mm');
};

/**
 * Format date to "YYYY-MM-DD" (e.g., "2024-01-15")
 */
export const formatDateISO = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('YYYY-MM-DD');
};

/**
 * Format date to "MM/DD/YYYY" (e.g., "01/15/2024")
 */
export const formatDateShort = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('MM/DD/YYYY');
};

/**
 * Format date to "MM/DD/YY" (e.g., "01/15/24")
 */
export const formatDateShort2DigitYear = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('MM/DD/YY');
};

export const formatWeekday = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('dddd');
};

/**
 * Format time to "HH:mm" (e.g., "14:30")
 */
export const formatTime = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('HH:mm');
};

export const formatDateTime12Hour = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('MMM DD, YYYY h:mm A');
};

export const formatTime12Hour = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).format('h:mm A');
};

export const formatDateTimeRange = (
  startDateString: string,
  endDateString: string
): string => {
  if (!isValidDate(startDateString) || !isValidDate(endDateString)) return '';
  const startDate = formatDateISO(startDateString);
  const endDate = formatDateISO(endDateString);
  const isDifferentDate = startDate !== endDate;

  let dateRangeString;
  if (isDifferentDate) {
    dateRangeString = `${formatDateTime(startDateString)} to ${formatDateTime(endDateString)}`;
  } else {
    dateRangeString = `${formatDate(startDateString)} ${formatTime12Hour(startDateString)} to ${formatTime12Hour(endDateString)}`;
  }
  return dateRangeString;
};

/**
 * Get relative time (e.g., "2 days ago", "3 hours ago")
 */
export const getRelativeTime = (dateString: string): string => {
  if (!isValidDate(dateString)) return '';
  return localizedMoment(dateString).fromNow();
};

/**
 * Check if date is today
 */
export const isToday = (dateString: string): boolean => {
  if (!isValidDate(dateString)) return false;
  const timezone = getPreferredTimezone();
  if (isDateOnly(dateString)) {
    return dateString === moment().tz(timezone).format('YYYY-MM-DD');
  }
  const date = moment.utc(dateString).tz(timezone);
  return date.isSame(moment().tz(timezone), 'day');
};

/**
 * Check if date is in the past
 */
export const isPast = (dateString: string): boolean => {
  if (!isValidDate(dateString)) return false;
  const dateKey = dateString.trim().slice(0, 10);
  if (isDateOnly(dateKey)) {
    return dateKey < getCurrentDateISO();
  }
  return localizedMoment(dateString).isBefore(
    moment().tz(getPreferredTimezone()),
    'day'
  );
};

/**
 * Check if date is in the future
 */
export const isFuture = (dateString: string): boolean => {
  if (!isValidDate(dateString)) return false;
  const dateKey = dateString.trim().slice(0, 10);
  if (isDateOnly(dateKey)) {
    return dateKey > getCurrentDateISO();
  }
  return localizedMoment(dateString).isAfter(
    moment().tz(getPreferredTimezone()),
    'day'
  );
};

/**
 * Get current date in ISO format (preferred timezone — never UTC via toISOString).
 */
export const getCurrentDateISO = (): string => {
  return moment().tz(getPreferredTimezone()).format('YYYY-MM-DD');
};

/**
 * Format a Date picker's local calendar parts as YYYY-MM-DD.
 * Do not use `date.toISOString().slice(0, 10)` — that is the UTC day.
 */
export const formatLocalDateISO = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Add calendar years to a YYYY-MM-DD (or ISO) date in the preferred timezone. */
export const addCalendarYearsToDateISO = (
  dateIso: string,
  years: number
): string => {
  const key = dateIso.trim().slice(0, 10);
  if (!isDateOnly(key)) return '';
  return moment
    .tz(key, 'YYYY-MM-DD', getPreferredTimezone())
    .add(years, 'years')
    .format('YYYY-MM-DD');
};

/** Browser-local Date carrying preferred-zone today's calendar components. */
export const getStartOfToday = (): Date => {
  const [year, month, day] = getCurrentDateISO().split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** True when the calendar day is today or in the future. */
export const isDateOnOrAfterToday = (date: Date): boolean => {
  const pickerDateKey = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
  return pickerDateKey >= getCurrentDateISO();
};

export const differenceInPreferredCalendarDays = (
  dateString: string,
  reference: Date = new Date()
): number => {
  if (!isValidDate(dateString)) return 0;
  const timezone = getPreferredTimezone();
  const dateKey = localizedMoment(dateString).format('YYYY-MM-DD');
  const referenceKey = moment(reference).tz(timezone).format('YYYY-MM-DD');
  return moment(dateKey, 'YYYY-MM-DD', true).diff(
    moment(referenceKey, 'YYYY-MM-DD', true),
    'days'
  );
};

/**
 * Latest of today and the given date (start of day) — for end-date min bounds.
 */
export const maxDateWithToday = (date: Date | null | undefined): Date => {
  const today = getStartOfToday();
  if (!date) return today;
  const candidate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  return candidate.getTime() > today.getTime() ? candidate : today;
};

/**
 * Get current date and time in ISO format
 */
export const getCurrentDateTimeISO = (): string => {
  return moment().format('YYYY-MM-DDTHH:mm:ss');
};

export function toUtcIsoFromPreferredLocalParts(
  dateYmd: string,
  timeHm: string
): string {
  return moment
    .tz(`${dateYmd} ${timeHm}`, 'YYYY-MM-DD HH:mm', getPreferredTimezone())
    .utc()
    .toISOString();
}

export function formatTimezoneOptionLabel(
  timezone: string,
  now = moment(),
  displayName?: string
): string {
  const localTime = now.clone().tz(timezone).locale(getMomentLocale());
  const label =
    displayName ??
    CURATED_TIMEZONES.find((option) => option.id === timezone)?.label ??
    timezone;

  return `${label} ${localTime.format('h:mm A')} (${localTime.format('z')})`;
}

export const DATE_FORMATS = {
  LONG: 'MMMM D, YYYY', // e.g., April 16, 2024
  SHORT: 'MM/DD/YYYY', // e.g., 04/16/2024
  TIME: 'h:mm A', // e.g., 3:45 PM
  FULL: 'MMMM D, YYYY h:mm A', // e.g., April 16, 2024 3:45 PM
  YEAR: 'YYYY',
  DEFAULT: 'YYYY-MM-DD HH:mm:ss',
  WITH_TZ: 'YYYY-MM-DD HH:mm:ss z',
  DATE_SHORT_TIME: 'DD/MM/yyyy HH:mm',
  SHORT_MONTH_AND_YEAR: 'MMM YYYY',
  ISO_DATE: 'YYYY-MM-DD'
};

export const isValidDate = (dateString: string): boolean => {
  if (!dateString?.trim()) return false;
  const trimmed = dateString.trim();
  const dateKey = trimmed.slice(0, 10);
  if (isDateOnly(dateKey)) {
    return moment(dateKey, 'YYYY-MM-DD', true).isValid();
  }
  return moment(trimmed).isValid();
};

export const formatDateLabel = (
  dateKey: string,
  dateFormat: string = 'D MMMM YYYY'
): string => {
  const locale = getMomentLocale();
  const date = moment(dateKey, 'DD/MM/YYYY').locale(locale);
  const today = moment().locale(locale);
  const yesterday = moment().subtract(1, 'days').locale(locale);

  if (date.isSame(today, 'day')) {
    return i18n.t('dateRangeShortcuts.today', { ns: 'common' });
  }
  if (date.isSame(yesterday, 'day')) {
    return i18n.t('dateRangeShortcuts.yesterday', { ns: 'common' });
  }
  return date.format(dateFormat);
};

/**
 * Calculate and format duration between two timestamps as "Xh YYm" (e.g., "1h 07m", "8h 00m")
 */
export const formatDuration = (
  startDateString: string,
  endDateString: string
): string => {
  if (!isValidDate(startDateString) || !isValidDate(endDateString)) return '';

  const start = moment(startDateString);
  const end = moment(endDateString);
  const duration = moment.duration(end.diff(start));

  const hours = Math.floor(duration.asHours());
  const minutes = duration.minutes();

  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
};

/** HH:MM:SS elapsed time (matches the live shift timer display). */
export const formatElapsedSeconds = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};
