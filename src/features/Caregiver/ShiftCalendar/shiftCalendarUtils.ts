import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import {
  getVisitScheduleTimestamp,
  resolveClientSummaryFromVisit
} from '@features/Caregiver/MyShift/myShiftHubUtils';
import { compareShiftsForDisplay } from '@helper/sortShifts';
import moment from 'moment';

import { formatDateISO, formatTime12Hour } from '@/helper/dateUtils';
import i18n from '@/i18n';

import type { IClient } from '@api/types/patient.dto';
import type {
  MyShiftClientSummary,
  MyShiftVisit
} from '@features/Caregiver/MyShift/myShiftHubTypes';

function tDsp(key: string) {
  return i18n.t(key, { ns: 'dsp' });
}

export { getVisitScheduleTimestamp };

export type CalendarViewMode = 'month' | 'week' | 'list';

const getVisitScheduledStart = (visit: MyShiftVisit) =>
  visit.scheduledStartAt || visit.startedAt;

const getVisitScheduledEnd = (visit: MyShiftVisit) =>
  visit.scheduledEndAt || visit.endedAt;

const sortMyShiftVisits = (visits: MyShiftVisit[]): MyShiftVisit[] =>
  [...visits].sort((a, b) =>
    compareShiftsForDisplay(
      { ...a, patient: undefined },
      { ...b, patient: undefined }
    )
  );

export const buildClientSummaryMap = (
  clients: IClient[]
): Record<string, MyShiftClientSummary> =>
  Object.fromEntries(
    clients.map((client) => [
      client.id,
      {
        clientId: client.id,
        firstName: client.firstName ?? '',
        lastName: client.lastName ?? '',
        address: client.address,
        phone: client.phone,
        primaryContactName: client.primaryContactName ?? null,
        primaryContactPhone: client.primaryContactPhone ?? null,
        profileImageFileId: client.profileImageFileId ?? null
      }
    ])
  );

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const getWeekdayLabels = () => WEEKDAY_LABELS;

export const startOfCalendarMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

export const addCalendarMonths = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + amount);
  return next;
};

export const isSameCalendarDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const monthGridDates = (monthDate: Date): Date[] => {
  const first = startOfCalendarMonth(monthDate);
  const sundayFirstOffset = first.getDay();
  const start = new Date(first);
  start.setDate(first.getDate() - sundayFirstOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
};

export const weekDatesFor = (anchor: Date): Date[] => {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
};

export const visitBelongsToDay = (visit: MyShiftVisit, day: Date): boolean => {
  const scheduleTs = getVisitScheduleTimestamp(visit);
  if (scheduleTs == null) return false;
  return (
    formatDateISO(new Date(scheduleTs).toISOString()) ===
    moment(day).format('YYYY-MM-DD')
  );
};

export const groupVisitsByDay = (
  visits: MyShiftVisit[],
  dates: Date[]
): Record<string, MyShiftVisit[]> => {
  const grouped: Record<string, MyShiftVisit[]> = {};

  for (const date of dates) {
    grouped[date.toISOString()] = [];
  }

  for (const visit of sortMyShiftVisits(visits)) {
    for (const date of dates) {
      if (visitBelongsToDay(visit, date)) {
        grouped[date.toISOString()].push(visit);
      }
    }
  }

  return grouped;
};

/**
 * Visits shown in the calendar cell of `selectedDate`. Grid cells are keyed by
 * their own date (local midnight), while the selected date may carry a time of
 * day (e.g. "today" = `new Date()`), so match by calendar day rather than by
 * the exact ISO key. Keeps the Shift Details panel in sync with the cell.
 */
export const getVisitsForSelectedDay = (
  visitsByDay: Record<string, MyShiftVisit[]>,
  dates: Date[],
  selectedDate: Date
): MyShiftVisit[] => {
  const exact = visitsByDay[selectedDate.toISOString()];
  if (exact) return exact;
  const cellDate = dates.find((date) => isSameCalendarDay(date, selectedDate));
  if (!cellDate) return [];
  return visitsByDay[cellDate.toISOString()] ?? [];
};

export const formatShiftTimeRange = (visit: MyShiftVisit): string => {
  const start = getVisitScheduledStart(visit);
  const end = getVisitScheduledEnd(visit);
  if (!start) return tDsp('calendar.timeNotSet');
  const startLabel = formatTime12Hour(start);
  const endLabel = end ? formatTime12Hour(end) : null;
  return endLabel ? `${startLabel} - ${endLabel}` : startLabel;
};

export const getShiftStatusLabel = (visit: MyShiftVisit): string => {
  if (visit.status === SHIFT_STATUS.RUNNING) {
    return tDsp('calendar.statusLabels.inProgress');
  }
  if (visit.status === SHIFT_STATUS.COMPLETED) {
    return tDsp('calendar.statusLabels.completed');
  }
  if (visit.status === SHIFT_STATUS.CANCELLED) {
    return tDsp('calendar.statusLabels.cancelled');
  }
  if (visit.status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return tDsp('shifts.listRow.pendingClockin');
  }
  if (visit.status === SHIFT_STATUS.SCHEDULED) {
    return tDsp('shifts.listRow.draft');
  }
  if (visit.status === SHIFT_STATUS.DRAFT || visit.draft) {
    return tDsp('shifts.listRow.draft');
  }
  if (visit.status === SHIFT_STATUS.IN_REVIEW) {
    return tDsp('calendar.statusLabels.inReview');
  }
  return tDsp('shifts.listRow.draft');
};

export const getShiftStatusVariant = (
  visit: MyShiftVisit
): 'success' | 'warning' | 'neutral' | 'info' => {
  if (visit.status === SHIFT_STATUS.RUNNING) return 'info';
  if (visit.status === SHIFT_STATUS.COMPLETED) return 'success';
  if (visit.status === SHIFT_STATUS.CANCELLED) return 'neutral';
  return 'success';
};

export const resolveShiftRoute = (
  visit?: MyShiftVisit | null
): string | null => {
  if (!visit?.id) return null;
  const id = String(visit.id);

  if (visit.status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return ROUTES.QUEUED_SHIFT.navigatePath?.(id) ?? null;
  }
  if (visit.status === SHIFT_STATUS.RUNNING) {
    return ROUTES.ONGOING_SHIFT.navigatePath?.(id) ?? null;
  }
  if (visit.status === SHIFT_STATUS.DRAFT || visit.draft) {
    return ROUTES.EDIT_VISIT.navigatePath?.(id) ?? null;
  }
  return ROUTES.VISIT_DETAILS.navigatePath?.(id) ?? null;
};

export const getVisitClientName = (visit: MyShiftVisit): string => {
  const client = resolveClientSummaryFromVisit(visit);
  if (!client) return tDsp('calendar.clientFallback');
  return (
    `${client.firstName} ${client.lastName}`.trim() ||
    tDsp('calendar.clientFallback')
  );
};

export const getVisitDurationHours = (visit: MyShiftVisit): number => {
  const start = getVisitScheduledStart(visit);
  const end = getVisitScheduledEnd(visit);
  if (!start || !end) return 0;
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  return diffMs > 0 ? diffMs / 3_600_000 : 0;
};

export const formatDurationHours = (hours: number): string => {
  if (!Number.isFinite(hours) || hours <= 0) return '0h 00m';
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  return `${wholeHours}h ${String(minutes).padStart(2, '0')}m`;
};

export const filterVisitsBySearch = (
  visits: MyShiftVisit[],
  query: string
): MyShiftVisit[] => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return visits;
  return visits.filter((visit) =>
    getVisitClientName(visit).toLowerCase().includes(normalized)
  );
};

export const visitsForMonth = (
  visits: MyShiftVisit[],
  monthDate: Date
): MyShiftVisit[] => {
  const monthKey = moment(monthDate).format('YYYY-MM');
  return visits.filter((visit) => {
    const scheduleTs = getVisitScheduleTimestamp(visit);
    if (scheduleTs == null) return false;
    return formatDateISO(new Date(scheduleTs).toISOString()).startsWith(
      monthKey
    );
  });
};

export const exportMonthShiftsCsv = (
  visits: MyShiftVisit[],
  monthDate: Date
): void => {
  const monthVisits = sortMyShiftVisits(visitsForMonth(visits, monthDate));
  const rows = [
    [
      tDsp('calendar.exportCsv.date'),
      tDsp('calendar.exportCsv.start'),
      tDsp('calendar.exportCsv.end'),
      tDsp('calendar.exportCsv.client'),
      tDsp('calendar.exportCsv.status')
    ].join(','),
    ...monthVisits.map((visit) => {
      const start = getVisitScheduledStart(visit);
      const end = getVisitScheduledEnd(visit);
      const date = start ? formatDateISO(start) : '';
      const startTime = start ? formatTime12Hour(start) : '';
      const endTime = end ? formatTime12Hour(end) : '';
      const client = getVisitClientName(visit).replace(/"/g, '""');
      const status = getShiftStatusLabel(visit);
      return [date, startTime, endTime, `"${client}"`, status].join(',');
    })
  ];

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `shift-calendar-${moment(monthDate).format('YYYY-MM')}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

export type CalendarClientSummary = MyShiftClientSummary;
