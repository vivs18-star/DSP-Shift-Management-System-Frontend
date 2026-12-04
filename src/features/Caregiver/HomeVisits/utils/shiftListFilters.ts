import { SHIFT_STATUS } from '@constant/index';
import { getShiftDisplayStatus } from '@features/Caregiver/HomeVisits/utils/shiftDisplayUtils';

import type { NewShiftSchemaType } from '@/types';

import {
  SHIFT_LIST_FILTER_PARAM,
  type ShiftListFilter,
  parseShiftListFilter
} from '../../Dashboard/utils/shiftStatFilters';

export const SHIFT_LIST_DATE_PRESET_PARAM = 'datePreset';
export const SHIFT_LIST_FROM_PARAM = 'from';
export const SHIFT_LIST_TO_PARAM = 'to';
export const SHIFT_LIST_STATUS_PARAM = 'status';
export const SHIFT_LIST_TIME_SCOPE_PARAM = 'timeScope';

export type ShiftTimeScope = 'all' | 'past' | 'future';

export type ShiftDatePreset =
  | 'today'
  | 'last-week'
  | 'this-month'
  | 'last-month'
  | 'this-year'
  | 'this-week'
  | 'custom';

export type ShiftStatusFilterValue =
  | 'PENDING_CLOCKIN'
  | 'COMPLETED'
  | 'APPROVED';

export type ShiftListFilterState = {
  datePreset: ShiftDatePreset | null;
  startDate: string | null;
  endDate: string | null;
  statuses: ShiftStatusFilterValue[];
  timeScope: ShiftTimeScope;
};

export const EMPTY_SHIFT_LIST_FILTERS: ShiftListFilterState = {
  datePreset: null,
  startDate: null,
  endDate: null,
  statuses: [],
  timeScope: 'all'
};

const STARTED_OR_CLOSED_STATUSES = new Set<string>([
  SHIFT_STATUS.RUNNING,
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.REJECTED,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.IN_REVIEW
]);

export const SHIFT_DATE_PRESET_OPTIONS = [
  { label: 'All dates', value: '' },
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'this-week' },
  { label: 'Last Week', value: 'last-week' },
  { label: 'This Month', value: 'this-month' },
  { label: 'Last Month', value: 'last-month' },
  { label: 'This Year', value: 'this-year' },
  { label: 'Custom range', value: 'custom' }
] as const;

export const SHIFT_STATUS_FILTER_OPTIONS: {
  label: string;
  value: ShiftStatusFilterValue;
}[] = [
  { label: 'Pending Client Clockin', value: 'PENDING_CLOCKIN' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Approved', value: 'APPROVED' }
];

/** Statuses never shown on the DSP All Shifts / Current Shift list. */
const HIDDEN_DSP_LIST_STATUSES = new Set<string>([
  SHIFT_STATUS.SCHEDULED,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.DRAFT,
  SHIFT_STATUS.RUNNING
]);

/** Manual time-entry form submitted but not yet approved/rejected by admin. */
export const isPendingFormSubmissionShift = (
  shift: Pick<NewShiftSchemaType, 'status' | 'isManualTimeEntry'>
): boolean =>
  Boolean(shift.isManualTimeEntry) &&
  (shift.status ?? '') === SHIFT_STATUS.COMPLETED;

/**
 * DSP shift list surfaces pending client clock-in, completed, approved, and
 * rejected rows — not scheduled, cancelled, draft, running rows, or form
 * submissions awaiting admin approval.
 */
export const isShiftVisibleOnDspList = (
  shift: Pick<NewShiftSchemaType, 'status' | 'draft' | 'isManualTimeEntry'>
): boolean => {
  const status = shift.status ?? '';
  if (HIDDEN_DSP_LIST_STATUSES.has(status)) return false;
  if (shift.draft === true && status !== SHIFT_STATUS.PENDING_CLOCKIN) {
    return false;
  }
  if (isPendingFormSubmissionShift(shift)) return false;
  return true;
};

const SHIFT_STATUS_FILTER_VALUES = new Set<ShiftStatusFilterValue>(
  SHIFT_STATUS_FILTER_OPTIONS.map((option) => option.value)
);

const DATE_PRESET_VALUES = new Set<ShiftDatePreset>([
  'today',
  'last-week',
  'this-month',
  'last-month',
  'this-year',
  'this-week',
  'custom'
]);

const startOfDay = (date: Date) => {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
};

/** Match PostgreSQL DATE_TRUNC('week') — week starts Monday. */
const startOfWeek = (date: Date) => {
  const next = startOfDay(date);
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  return next;
};

const startOfMonth = (date: Date) => {
  const next = startOfDay(date);
  next.setDate(1);
  return next;
};

const isInRange = (value: Date, rangeStart: Date, rangeEnd: Date) => {
  const time = value.getTime();
  return time >= rangeStart.getTime() && time < rangeEnd.getTime();
};

const parseDateParam = (value: string | null): string | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : value;
};

const parseDatePreset = (value: string | null): ShiftDatePreset | null => {
  if (!value || !DATE_PRESET_VALUES.has(value as ShiftDatePreset)) {
    return null;
  }
  return value as ShiftDatePreset;
};

const TIME_SCOPE_VALUES = new Set<ShiftTimeScope>(['all', 'past', 'future']);

const parseTimeScopeParam = (value: string | null): ShiftTimeScope => {
  if (!value || !TIME_SCOPE_VALUES.has(value as ShiftTimeScope)) {
    return 'all';
  }
  return value as ShiftTimeScope;
};

const parseStatusParam = (value: string | null): ShiftStatusFilterValue[] => {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is ShiftStatusFilterValue =>
      SHIFT_STATUS_FILTER_VALUES.has(item as ShiftStatusFilterValue)
    )
    .slice(0, 1);
};

const legacyFilterToState = (legacy: ShiftListFilter): ShiftListFilterState => {
  switch (legacy) {
    case 'today':
      return { ...EMPTY_SHIFT_LIST_FILTERS, datePreset: 'today' };
    case 'this-week':
      return { ...EMPTY_SHIFT_LIST_FILTERS, datePreset: 'this-week' };
    case 'completed-month':
      return {
        ...EMPTY_SHIFT_LIST_FILTERS,
        datePreset: 'this-month',
        statuses: ['COMPLETED']
      };
    default:
      return EMPTY_SHIFT_LIST_FILTERS;
  }
};

export const formatDateParam = (date: Date | string | null): string | null => {
  if (!date) return null;
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const parseShiftListFiltersFromSearchParams = (
  searchParams: URLSearchParams
): ShiftListFilterState => {
  const legacy = parseShiftListFilter(
    searchParams.get(SHIFT_LIST_FILTER_PARAM)
  );
  if (legacy) {
    return legacyFilterToState(legacy);
  }

  const startDate = parseDateParam(searchParams.get(SHIFT_LIST_FROM_PARAM));
  const endDate = parseDateParam(searchParams.get(SHIFT_LIST_TO_PARAM));
  const statuses = parseStatusParam(searchParams.get(SHIFT_LIST_STATUS_PARAM));
  const timeScope = parseTimeScopeParam(
    searchParams.get(SHIFT_LIST_TIME_SCOPE_PARAM)
  );
  const datePreset =
    parseDatePreset(searchParams.get(SHIFT_LIST_DATE_PRESET_PARAM)) ??
    (startDate || endDate ? 'custom' : null);

  return {
    datePreset,
    startDate,
    endDate,
    statuses,
    timeScope
  };
};

export const buildShiftListFilterSearchParams = (
  current: URLSearchParams,
  filters: ShiftListFilterState
): URLSearchParams => {
  const next = new URLSearchParams(current);
  next.delete(SHIFT_LIST_FILTER_PARAM);

  if (filters.datePreset && filters.datePreset !== 'custom') {
    next.set(SHIFT_LIST_DATE_PRESET_PARAM, filters.datePreset);
    next.delete(SHIFT_LIST_FROM_PARAM);
    next.delete(SHIFT_LIST_TO_PARAM);
  } else if (
    filters.datePreset === 'custom' ||
    filters.startDate ||
    filters.endDate
  ) {
    if (filters.datePreset === 'custom') {
      next.set(SHIFT_LIST_DATE_PRESET_PARAM, 'custom');
    } else {
      next.delete(SHIFT_LIST_DATE_PRESET_PARAM);
    }
    if (filters.startDate) next.set(SHIFT_LIST_FROM_PARAM, filters.startDate);
    else next.delete(SHIFT_LIST_FROM_PARAM);
    if (filters.endDate) next.set(SHIFT_LIST_TO_PARAM, filters.endDate);
    else next.delete(SHIFT_LIST_TO_PARAM);
  } else {
    next.delete(SHIFT_LIST_DATE_PRESET_PARAM);
    next.delete(SHIFT_LIST_FROM_PARAM);
    next.delete(SHIFT_LIST_TO_PARAM);
  }

  if (filters.statuses.length > 0) {
    next.set(SHIFT_LIST_STATUS_PARAM, filters.statuses.join(','));
  } else {
    next.delete(SHIFT_LIST_STATUS_PARAM);
  }

  if (filters.timeScope === 'past' || filters.timeScope === 'future') {
    next.set(SHIFT_LIST_TIME_SCOPE_PARAM, filters.timeScope);
  } else {
    next.delete(SHIFT_LIST_TIME_SCOPE_PARAM);
  }

  return next;
};

export const getShiftReferenceDate = (
  shift: NewShiftSchemaType
): Date | null => {
  const raw =
    shift.scheduledStartAt ||
    shift.startedAt ||
    shift.dateOfService ||
    (shift as { submittedAt?: string }).submittedAt ||
    shift.endedAt ||
    shift.createdAt;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

type DateRange = { start: Date; end: Date };

const getTodayRange = (now: Date): DateRange => {
  const start = startOfDay(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
};

const getThisWeekRange = (now: Date): DateRange => {
  const start = startOfWeek(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
};

const getLastWeekRange = (now: Date): DateRange => {
  const thisWeekStart = startOfWeek(now);
  const start = new Date(thisWeekStart);
  start.setDate(start.getDate() - 7);
  return { start, end: thisWeekStart };
};

const getThisMonthRange = (now: Date): DateRange => {
  const start = startOfMonth(now);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { start, end };
};

const getLastMonthRange = (now: Date): DateRange => {
  const thisMonthStart = startOfMonth(now);
  const end = new Date(thisMonthStart);
  const start = new Date(thisMonthStart);
  start.setMonth(start.getMonth() - 1);
  return { start, end };
};

const getThisYearRange = (now: Date): DateRange => {
  const start = new Date(now.getFullYear(), 0, 1);
  const end = new Date(now.getFullYear() + 1, 0, 1);
  return { start, end };
};

const getCustomRange = (
  startDate: string | null,
  endDate: string | null
): DateRange | null => {
  if (!startDate && !endDate) return null;

  const start = startDate
    ? startOfDay(new Date(`${startDate}T00:00:00`))
    : new Date(0);
  const end = endDate
    ? (() => {
        const next = startOfDay(new Date(`${endDate}T00:00:00`));
        next.setDate(next.getDate() + 1);
        return next;
      })()
    : new Date(8640000000000000);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }

  return { start, end };
};

const resolveDateRange = (
  filters: ShiftListFilterState,
  now = new Date()
): DateRange | null => {
  switch (filters.datePreset) {
    case 'today':
      return getTodayRange(now);
    case 'this-week':
      return getThisWeekRange(now);
    case 'last-week':
      return getLastWeekRange(now);
    case 'this-month':
      return getThisMonthRange(now);
    case 'last-month':
      return getLastMonthRange(now);
    case 'this-year':
      return getThisYearRange(now);
    case 'custom':
      return getCustomRange(filters.startDate, filters.endDate);
    default:
      return getCustomRange(filters.startDate, filters.endDate);
  }
};

export const hasDateOrStatusShiftListFilters = (
  filters: ShiftListFilterState
): boolean => {
  const hasDateFilter =
    Boolean(filters.datePreset && filters.datePreset !== 'custom') ||
    Boolean(filters.startDate || filters.endDate);

  return hasDateFilter || filters.statuses.length > 0;
};

/** Date-based past/future: cancelled/scheduled rows follow their reference date. */
const matchesTimeScope = (
  shift: NewShiftSchemaType,
  timeScope: ShiftTimeScope,
  now: Date
): boolean => {
  if (timeScope === 'all') return true;
  const referenceDate = getShiftReferenceDate(shift);
  if (!referenceDate) return false;
  if (timeScope === 'past') {
    return referenceDate.getTime() < now.getTime();
  }
  return referenceDate.getTime() >= now.getTime();
};

export const hasActiveShiftListFilters = (
  filters: ShiftListFilterState
): boolean =>
  hasDateOrStatusShiftListFilters(filters) ||
  (filters.timeScope ?? 'all') !== 'all';

export const getShiftListFilterKey = (filters: ShiftListFilterState): string =>
  [
    filters.timeScope ?? 'all',
    filters.datePreset ?? '',
    filters.startDate ?? '',
    filters.endDate ?? '',
    filters.statuses.join(',')
  ].join('|');

export const isFutureShift = (
  shift: NewShiftSchemaType,
  now = new Date()
): boolean => {
  if (STARTED_OR_CLOSED_STATUSES.has(shift.status ?? '')) {
    return false;
  }
  if (shift.endedAt) {
    return false;
  }

  const referenceDate = getShiftReferenceDate(shift);
  if (!referenceDate) return false;
  return referenceDate.getTime() > now.getTime();
};

const getShiftReferenceTimestamp = (shift: NewShiftSchemaType): number => {
  return getShiftReferenceDate(shift)?.getTime() ?? 0;
};

export const sortShiftsForTimeScope = (
  shifts: NewShiftSchemaType[],
  timeScope: ShiftTimeScope,
  now = new Date()
): NewShiftSchemaType[] => {
  const decorated = shifts.map((shift) => ({
    shift,
    timestamp: getShiftReferenceTimestamp(shift),
    future: isFutureShift(shift, now)
  }));

  if (timeScope === 'future') {
    return decorated
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((item) => item.shift);
  }

  if (timeScope === 'past') {
    return decorated
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((item) => item.shift);
  }

  return decorated
    .sort((a, b) => {
      if (a.future !== b.future) return a.future ? -1 : 1;
      if (a.future) return a.timestamp - b.timestamp;
      return b.timestamp - a.timestamp;
    })
    .map((item) => item.shift);
};

export const filterShiftsByListFilters = (
  shifts: NewShiftSchemaType[],
  filters: ShiftListFilterState,
  now = new Date()
): NewShiftSchemaType[] => {
  const dateRange = resolveDateRange(filters, now);
  const statusSet =
    filters.statuses.length > 0 ? new Set(filters.statuses) : null;

  return shifts.filter((shift) => {
    if (!matchesTimeScope(shift, filters.timeScope ?? 'all', now)) {
      return false;
    }

    if (dateRange) {
      const referenceDate = getShiftReferenceDate(shift);
      if (
        !referenceDate ||
        !isInRange(referenceDate, dateRange.start, dateRange.end)
      ) {
        return false;
      }
    }

    if (statusSet) {
      const displayStatus = getShiftDisplayStatus(shift);
      if (!statusSet.has(displayStatus as ShiftStatusFilterValue)) {
        return false;
      }
    }

    return true;
  });
};

export const getShiftListFilterSummaryLabels = (
  filters: ShiftListFilterState
): string[] => {
  const labels: string[] = [];

  if (filters.datePreset && filters.datePreset !== 'custom') {
    const presetLabel = SHIFT_DATE_PRESET_OPTIONS.find(
      (option) => option.value === filters.datePreset
    )?.label;
    if (presetLabel) labels.push(presetLabel);
  } else if (filters.startDate || filters.endDate) {
    labels.push(
      `Custom: ${filters.startDate ?? '…'} – ${filters.endDate ?? '…'}`
    );
  }

  filters.statuses.forEach((status) => {
    labels.push(status);
  });

  return labels;
};
