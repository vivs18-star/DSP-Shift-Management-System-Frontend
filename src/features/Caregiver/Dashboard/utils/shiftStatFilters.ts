import { SHIFT_STATUS } from '@constant/index';

import i18n from '@/i18n';
import type { NewShiftSchemaType } from '@/types';

export const SHIFT_LIST_FILTER_PARAM = 'filter';

export type ShiftListFilter = 'today' | 'this-week' | 'completed-month';

export const parseShiftListFilter = (
  value: string | null
): ShiftListFilter | null => {
  if (
    value === 'today' ||
    value === 'this-week' ||
    value === 'completed-month'
  ) {
    return value;
  }
  return null;
};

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

const getShiftStartedAt = (shift: NewShiftSchemaType) => {
  const raw = shift.startedAt || shift.scheduledStartAt;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const isExcludedFromPeriodStats = (shift: NewShiftSchemaType) =>
  shift.draft === true || shift.status === SHIFT_STATUS.PENDING_CLOCKIN;

const getCompletedAt = (shift: NewShiftSchemaType) => {
  const raw = shift.submittedAt || shift.endedAt || shift.startedAt;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const filterShiftsByStatFilter = (
  shifts: NewShiftSchemaType[],
  filter: ShiftListFilter
) => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  const weekStart = startOfWeek(now);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const monthStart = startOfMonth(now);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  return shifts.filter((shift) => {
    if (filter === 'completed-month') {
      if (shift.status !== SHIFT_STATUS.COMPLETED) return false;
      const completedAt = getCompletedAt(shift);
      return completedAt ? isInRange(completedAt, monthStart, monthEnd) : false;
    }

    if (isExcludedFromPeriodStats(shift)) return false;
    const startedAt = getShiftStartedAt(shift);
    if (!startedAt) return false;

    if (filter === 'today') {
      return isInRange(startedAt, todayStart, todayEnd);
    }

    return isInRange(startedAt, weekStart, weekEnd);
  });
};

export const getShiftListFilterLabel = (filter: ShiftListFilter) => {
  switch (filter) {
    case 'today':
      return i18n.t('dashboard.stats.todaysVisits', { ns: 'dsp' });
    case 'this-week':
      return i18n.t('dashboard.stats.thisWeek', { ns: 'dsp' });
    case 'completed-month':
      return `${i18n.t('dashboard.stats.completed', { ns: 'dsp' })} ${i18n.t('dashboard.stats.thisMonth', { ns: 'dsp' })}`;
    default:
      return '';
  }
};
