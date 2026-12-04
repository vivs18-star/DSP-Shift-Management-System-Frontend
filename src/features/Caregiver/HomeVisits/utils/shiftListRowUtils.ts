import { SHIFT_STATUS } from '@constant/index';
import { getShiftDisplayStatus } from '@features/Caregiver/HomeVisits/utils/shiftDisplayUtils';
import clsx from 'clsx';
import moment from 'moment';

import { formatDate, formatTime12Hour } from '@/helper/dateUtils';
import type { NewShiftSchemaType } from '@/types';

import type { ShiftStatusFilterValue } from '@features/Caregiver/HomeVisits/utils/shiftListFilters';
import type { TFunction } from 'i18next';

const getVisitScheduledStart = (
  visit: Pick<NewShiftSchemaType, 'scheduledStartAt' | 'startedAt'>
) => visit.scheduledStartAt || visit.startedAt;

const getVisitScheduledEnd = (
  visit: Pick<NewShiftSchemaType, 'scheduledEndAt' | 'endedAt'>
) => visit.scheduledEndAt || visit.endedAt;

export const getShiftClientInitials = (clientName?: string | null): string => {
  const parts = (clientName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
};

export const formatShiftListDate = (value?: string | null): string => {
  if (!value || !moment(value).isValid()) return '—';
  return formatDate(value);
};

export const formatShiftListTimeRange = (
  start?: string | null,
  end?: string | null
): string => {
  if (!start || !moment(start).isValid()) return '—';
  const startTime = formatTime12Hour(start);
  if (!end || !moment(end).isValid()) return startTime;
  return `${startTime} - ${formatTime12Hour(end)}`;
};

export const formatShiftDurationLabel = (
  start?: string | null,
  end?: string | null,
  t?: TFunction<'dsp'>
): string | null => {
  if (!start || !end) return null;
  const startMs = moment(start).valueOf();
  const endMs = moment(end).valueOf();
  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    return null;
  }
  const hours = String(
    Math.round((endMs - startMs) / (1000 * 60 * 60))
  ).padStart(2, '0');
  return t ? t('shifts.listRow.hoursDuration', { hours }) : `${hours} hrs`;
};

export const getShiftListStatusLabel = (
  shift: Pick<NewShiftSchemaType, 'status' | 'draft' | 'startedAt' | 'endedAt'>,
  t: TFunction<'dsp'>
): string => {
  const displayStatus = getShiftDisplayStatus(shift);
  if (displayStatus === SHIFT_STATUS.RUNNING) {
    return t('shifts.listRow.clockedIn');
  }
  if (displayStatus === SHIFT_STATUS.PENDING_CLOCKIN) {
    return t('shifts.listRow.pendingClockin');
  }
  if (displayStatus === SHIFT_STATUS.DRAFT) {
    return t('shifts.listRow.draft');
  }
  if (displayStatus === SHIFT_STATUS.COMPLETED) {
    return t('shifts.listRow.completed');
  }
  if (displayStatus === SHIFT_STATUS.APPROVED) {
    return t('shifts.listRow.approved');
  }
  return displayStatus;
};

export const getShiftListStatusSubtitle = (
  shift: Pick<
    NewShiftSchemaType,
    | 'status'
    | 'draft'
    | 'startedAt'
    | 'endedAt'
    | 'scheduledStartAt'
    | 'submittedAt'
  >,
  t: TFunction<'dsp'>
): string => {
  const displayStatus = getShiftDisplayStatus(shift);

  if (
    displayStatus === SHIFT_STATUS.COMPLETED ||
    displayStatus === SHIFT_STATUS.APPROVED
  ) {
    const completedAt = shift.submittedAt ?? shift.endedAt;
    if (completedAt) {
      return t('shifts.listRow.completedOn', {
        date: formatDate(completedAt)
      });
    }
  }

  if (displayStatus === SHIFT_STATUS.RUNNING) {
    return t('shifts.listRow.inProgress');
  }

  return '';
};

const SHIFT_LIST_STATUS_SURFACE_CLASS = {
  draft: 'bg-muted text-foreground ring-1 ring-border',
  pendingClockin:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200/85',
  running:
    'bg-dsp-stat-blue-surface text-dsp-stat-blue ring-1 ring-dsp-stat-blue/20 dark:text-dsp-stat-blue',
  completed:
    'bg-peach-50 text-dsp-link ring-1 ring-dsp-cta/10 dark:bg-dsp-qa-shift-circle/60 dark:text-dsp-link/85 dark:ring-dsp-link/15'
} as const;

export const SHIFT_LIST_STATUS_FILTER_TAB_CLASS: Record<
  ShiftStatusFilterValue,
  string
> = {
  PENDING_CLOCKIN: `border-amber-200/80 ${SHIFT_LIST_STATUS_SURFACE_CLASS.pendingClockin} dark:border-amber-800/40`,
  COMPLETED: `border-dsp-cta/20 ${SHIFT_LIST_STATUS_SURFACE_CLASS.completed} dark:border-dsp-link/20`,
  APPROVED: `border-dsp-stat-blue/20 ${SHIFT_LIST_STATUS_SURFACE_CLASS.running} dark:border-dsp-stat-blue/30`
};

export const shiftListStatusFilterTabClass = (
  status: ShiftStatusFilterValue,
  selected: boolean
): string =>
  clsx(
    'h-9 rounded-[6px] border px-3 text-[12px] font-semibold transition-colors',
    SHIFT_LIST_STATUS_FILTER_TAB_CLASS[status],
    selected && 'ring-2 ring-offset-1 ring-current/20 shadow-sm'
  );

export const shiftListStatusBadgeClass = (
  shift: Pick<NewShiftSchemaType, 'status' | 'draft' | 'startedAt' | 'endedAt'>
): string => {
  const displayStatus = getShiftDisplayStatus(shift);
  switch (displayStatus) {
    case SHIFT_STATUS.RUNNING:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.running;
    case SHIFT_STATUS.COMPLETED:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.completed;
    case SHIFT_STATUS.APPROVED:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.running;
    case SHIFT_STATUS.PENDING_CLOCKIN:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.pendingClockin;
    case SHIFT_STATUS.DRAFT:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.draft;
    case SHIFT_STATUS.CANCELLED:
      return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300';
    default:
      return SHIFT_LIST_STATUS_SURFACE_CLASS.draft;
  }
};

export const getShiftListRowSchedule = (
  shift: Pick<
    NewShiftSchemaType,
    | 'startedAt'
    | 'endedAt'
    | 'scheduledStartAt'
    | 'scheduledEndAt'
    | 'status'
    | 'draft'
  >,
  t?: TFunction<'dsp'>
) => {
  const start = getVisitScheduledStart(shift);
  const end = getVisitScheduledEnd(shift);
  return {
    dateLabel: formatShiftListDate(start),
    timeRangeLabel: formatShiftListTimeRange(start, end),
    durationLabel: formatShiftDurationLabel(start, end, t)
  };
};
