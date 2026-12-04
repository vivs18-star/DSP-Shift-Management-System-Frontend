import { format, isBefore, startOfDay } from 'date-fns';

import { formatDateISO, formatTime12Hour } from '@/helper/dateUtils';

export const PAST_SHIFT_CANCEL_TOOLTIP = 'Cannot cancel shift on a past date.';

export const PAST_SHIFT_EDIT_MESSAGE = 'Past shifts cannot be edited.';

export function isPastDate(date: Date): boolean {
  return isBefore(startOfDay(date), startOfDay(new Date()));
}

/** True when an occurrence's end falls on a later calendar day than its start (preferred timezone). */
export function endsOnNextDay(start?: string, end?: string): boolean {
  if (!start || !end) return false;
  const startDay = formatDateISO(start);
  const endDay = formatDateISO(end);
  if (!startDay || !endDay) return false;
  return endDay > startDay;
}

export function formatShiftTimeRange(
  start?: string,
  end?: string,
  nextDayLabel?: string
): string {
  if (!start || !end) return '—';
  const range = `${formatTime12Hour(start)} – ${formatTime12Hour(end)}`;
  return nextDayLabel && endsOnNextDay(start, end)
    ? `${range} ${nextDayLabel}`
    : range;
}

export function formatOccurrenceDate(date: string): string {
  return format(new Date(`${date}T12:00:00`), 'EEEE, MMM d, yyyy');
}

export function normalizeOccurrenceDateKey(value?: string | null): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match?.[1] ?? value.slice(0, 10);
}

export function buildYearOptions(count = 6) {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: count }, (_, i) => {
    const year = currentYear + i;
    return { value: String(year), label: String(year) };
  });
}

export const MONTH_OPTIONS = [
  { value: '0', label: 'January' },
  { value: '1', label: 'February' },
  { value: '2', label: 'March' },
  { value: '3', label: 'April' },
  { value: '4', label: 'May' },
  { value: '5', label: 'June' },
  { value: '6', label: 'July' },
  { value: '7', label: 'August' },
  { value: '8', label: 'September' },
  { value: '9', label: 'October' },
  { value: '10', label: 'November' },
  { value: '11', label: 'December' }
];
