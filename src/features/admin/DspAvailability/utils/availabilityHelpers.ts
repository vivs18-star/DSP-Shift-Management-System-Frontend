import { isDateOnOrAfterToday } from '@/helper/dateUtils';

import type {
  AvailabilityDayPayload,
  AvailabilityIntervalPayload,
  DspAvailabilityDTO
} from '@api/types/dspAvailability.dto';

export const WEEKDAY_UI_ORDER: { label: string; dayOfWeek: number }[] = [
  { label: 'Monday', dayOfWeek: 1 },
  { label: 'Tuesday', dayOfWeek: 2 },
  { label: 'Wednesday', dayOfWeek: 3 },
  { label: 'Thursday', dayOfWeek: 4 },
  { label: 'Friday', dayOfWeek: 5 },
  { label: 'Saturday', dayOfWeek: 6 },
  { label: 'Sunday', dayOfWeek: 0 }
];

export const DEFAULT_INTERVAL: AvailabilityIntervalPayload = {
  startTime: '08:00',
  endTime: '17:00'
};

/** Blank interval for "+ Add more" — user must pick start/end times. */
export const EMPTY_INTERVAL: AvailabilityIntervalPayload = {
  startTime: '',
  endTime: ''
};

export function getDayLabel(dayOfWeek: number): string {
  return (
    WEEKDAY_UI_ORDER.find((day) => day.dayOfWeek === dayOfWeek)?.label ??
    `Day ${dayOfWeek}`
  );
}

export function normalizeTimeToHHmm(time: string): string | null {
  if (!time?.trim()) return null;

  if (time.includes('T')) {
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return null;
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatDisplayTime(time: string): string {
  const normalized = normalizeTimeToHHmm(time);
  if (!normalized) return time;

  const [hours, minutes] = normalized.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(1970, 0, 1, hours, minutes)));
}

const parseMinutes = (time: string) => {
  const normalized = normalizeTimeToHHmm(time);
  if (!normalized) return Number.NaN;
  const [hours, minutes] = normalized.split(':').map(Number);
  return hours * 60 + minutes;
};

export function createDefaultDays(): AvailabilityDayPayload[] {
  return WEEKDAY_UI_ORDER.map(({ dayOfWeek }) => ({
    dayOfWeek,
    isActive: dayOfWeek >= 1 && dayOfWeek <= 5,
    intervals: [{ ...DEFAULT_INTERVAL }]
  }));
}

export function resolveEffectiveAvailabilityRange(input: {
  startDate?: string;
  endDate?: string;
}): { startDate: string; endDate: string } | null {
  if (!input.startDate || !input.endDate) return null;
  if (input.endDate <= input.startDate) return null;

  return {
    startDate: input.startDate,
    endDate: input.endDate
  };
}

export function isDateInAvailabilityRange(
  dateStr: string,
  range: { startDate: string; endDate: string }
): boolean {
  return dateStr >= range.startDate && dateStr <= range.endDate;
}

export function sanitizeExcludeDatesForRange(
  excludeDates: string[],
  range: { startDate: string; endDate: string } | null,
  days?: AvailabilityDayPayload[]
): string[] {
  const activeWeekdays = days
    ? getActiveWeekdaySet(days)
    : new Set([0, 1, 2, 3, 4, 5, 6]);

  return [
    ...new Set(
      excludeDates.filter((date) =>
        isSelectableExcludeDate(date, range, activeWeekdays)
      )
    )
  ].sort();
}

export function getActiveWeekdaySet(
  days: AvailabilityDayPayload[]
): Set<number> {
  return new Set(
    days.filter((day) => day.isActive).map((day) => day.dayOfWeek)
  );
}

export function isDateOnActiveWeekday(
  dateKey: string,
  activeWeekdays: Set<number>
): boolean {
  const parsed = parseAvailabilityDateKey(dateKey);
  if (!parsed) return false;
  return activeWeekdays.has(parsed.getDay());
}

export function isFutureOrTodayDateKey(dateKey: string): boolean {
  const parsed = parseAvailabilityDateKey(dateKey);
  if (!parsed) return false;
  return isDateOnOrAfterToday(parsed);
}

export function isSelectableExcludeDate(
  dateKey: string,
  range: { startDate: string; endDate: string } | null,
  activeWeekdays: Set<number>
): boolean {
  if (!isFutureOrTodayDateKey(dateKey)) return false;
  if (!range) return true;
  if (!isDateInAvailabilityRange(dateKey, range)) return false;
  return isDateOnActiveWeekday(dateKey, activeWeekdays);
}

export function parseAvailabilityDateKey(value?: string): Date | null {
  return value ? new Date(`${value}T12:00:00`) : null;
}

export function toAvailabilityDateKey(date: Date | string): string {
  if (!(date instanceof Date)) return String(date).slice(0, 10);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function mapAvailabilityToForm(
  availability: DspAvailabilityDTO | null | undefined
): {
  startDate: string;
  endDate: string;
  days: AvailabilityDayPayload[];
  excludeDates: string[];
} {
  if (!availability) {
    return {
      startDate: '',
      endDate: '',
      days: createDefaultDays(),
      excludeDates: []
    };
  }

  const dayMap = new Map<number, AvailabilityDayPayload>();
  for (const day of availability.days ?? []) {
    dayMap.set(day.dayOfWeek, {
      dayOfWeek: day.dayOfWeek,
      isActive: day.isActive,
      intervals: day.isActive
        ? (day.intervals ?? []).map((interval) => ({
            startTime:
              normalizeTimeToHHmm(interval.startTime) ??
              interval.startTime.slice(0, 5),
            endTime:
              normalizeTimeToHHmm(interval.endTime) ??
              interval.endTime.slice(0, 5)
          }))
        : [{ ...DEFAULT_INTERVAL }]
    });
  }

  return {
    startDate: availability.startDate ?? '',
    endDate: availability.endDate ?? '',
    days: WEEKDAY_UI_ORDER.map(
      ({ dayOfWeek }) =>
        dayMap.get(dayOfWeek) ?? {
          dayOfWeek,
          isActive: false,
          intervals: [{ ...DEFAULT_INTERVAL }]
        }
    ),
    excludeDates: (availability.excludeDates ?? [])
      .map((entry) => entry.excludeDate)
      .sort()
  };
}

export function sanitizeDaysForSave(
  days: AvailabilityDayPayload[]
): AvailabilityDayPayload[] {
  return days.map((day) => ({
    dayOfWeek: day.dayOfWeek,
    isActive: day.isActive,
    intervals: day.isActive
      ? day.intervals.map((interval) => ({
          startTime:
            normalizeTimeToHHmm(interval.startTime) ?? interval.startTime,
          endTime: normalizeTimeToHHmm(interval.endTime) ?? interval.endTime
        }))
      : []
  }));
}

const overlaps = (
  a: AvailabilityIntervalPayload,
  b: AvailabilityIntervalPayload
) =>
  parseMinutes(a.startTime) < parseMinutes(b.endTime) &&
  parseMinutes(b.startTime) < parseMinutes(a.endTime);

const isDuplicate = (
  a: AvailabilityIntervalPayload,
  b: AvailabilityIntervalPayload
) => {
  const aStart = normalizeTimeToHHmm(a.startTime);
  const aEnd = normalizeTimeToHHmm(a.endTime);
  const bStart = normalizeTimeToHHmm(b.startTime);
  const bEnd = normalizeTimeToHHmm(b.endTime);
  return aStart === bStart && aEnd === bEnd;
};

export function getIntervalErrors(
  interval: AvailabilityIntervalPayload
): string | null {
  const start = normalizeTimeToHHmm(interval.startTime);
  const end = normalizeTimeToHHmm(interval.endTime);

  if (!start || !end) {
    return 'Select valid start and end times.';
  }

  if (parseMinutes(end) <= parseMinutes(start)) {
    return `End time (${formatDisplayTime(end)}) must be after start time (${formatDisplayTime(start)}).`;
  }

  return null;
}

export function getDayIntervalErrors(day: AvailabilityDayPayload): string[] {
  if (!day.isActive) return [];

  const errors = day.intervals.map(
    (interval) => getIntervalErrors(interval) ?? ''
  );

  for (let i = 0; i < day.intervals.length; i += 1) {
    for (let j = i + 1; j < day.intervals.length; j += 1) {
      const first = day.intervals[i];
      const second = day.intervals[j];

      if (getIntervalErrors(first) || getIntervalErrors(second)) {
        continue;
      }

      if (isDuplicate(first, second)) {
        const message = 'Duplicate of another interval on this day.';
        if (!errors[j]) errors[j] = message;
        if (!errors[i]) errors[i] = message;
        continue;
      }

      if (overlaps(first, second)) {
        const message = `Overlaps with interval ${i + 1} (${formatDisplayTime(first.startTime)} – ${formatDisplayTime(first.endTime)}).`;
        if (!errors[j]) errors[j] = message;
      }
    }
  }

  return errors;
}

export function validateAvailabilityForm(input: {
  dspId: string;
  startDate?: string;
  endDate?: string;
  days: AvailabilityDayPayload[];
  excludeDates?: string[];
}): string | null {
  if (!input.dspId) return 'Please select a DSP before saving availability.';

  const sanitizedDays = sanitizeDaysForSave(input.days);
  const activeDays = sanitizedDays.filter((day) => day.isActive);
  if (!activeDays.length) return 'At least one active day is required.';

  for (const day of sanitizedDays) {
    if (!day.isActive) continue;

    const dayLabel = getDayLabel(day.dayOfWeek);

    if (!day.intervals.length) {
      return `${dayLabel} requires at least one interval.`;
    }

    const intervalErrors = getDayIntervalErrors(day);
    const errorIndex = intervalErrors.findIndex((error) => Boolean(error));
    if (errorIndex >= 0) {
      return `${dayLabel} interval ${errorIndex + 1}: ${intervalErrors[errorIndex]}`;
    }
  }

  if (input.startDate && input.endDate && input.endDate <= input.startDate) {
    return 'End date must be after start date.';
  }
  if (input.startDate && !input.endDate) {
    return 'End date is required when a custom date range start is set.';
  }
  if (!input.startDate && input.endDate) {
    return 'Start date is required when a custom date range end is set.';
  }

  const range = resolveEffectiveAvailabilityRange(input);
  const excludeDates = input.excludeDates ?? [];

  const activeWeekdays = getActiveWeekdaySet(sanitizedDays);

  for (const date of excludeDates) {
    if (!isFutureOrTodayDateKey(date)) {
      return `Exclude date ${date} cannot be in the past.`;
    }

    if (range && !isDateInAvailabilityRange(date, range)) {
      return `Exclude date ${date} is outside the availability range (${range.startDate} to ${range.endDate}).`;
    }

    if (range && !isDateOnActiveWeekday(date, activeWeekdays)) {
      const parsed = parseAvailabilityDateKey(date);
      const dayLabel = parsed ? getDayLabel(parsed.getDay()) : 'Inactive day';
      return `Exclude date ${date} falls on ${dayLabel}, which is not an active availability day.`;
    }
  }

  return null;
}
