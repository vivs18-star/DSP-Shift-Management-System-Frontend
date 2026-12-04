import { SHIFT_STATUS } from '@constant/index';

import i18n from '@/i18n';

import { getVisitScheduledStart } from './visitDisplay';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

export type VisitTimelineStatus = 'upcoming' | 'pending' | 'completed';

const isActiveShift = (visit: MyShiftVisit) =>
  visit.status !== SHIFT_STATUS.COMPLETED &&
  visit.status !== SHIFT_STATUS.CANCELLED;

const startOfToday = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
};

const endOfToday = () => {
  const end = startOfToday();
  end.setDate(end.getDate() + 1);
  return end;
};

const isDateToday = (value?: string | null) => {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const time = date.getTime();
  return time >= startOfToday().getTime() && time < endOfToday().getTime();
};

const sortByScheduledStart = (a: MyShiftVisit, b: MyShiftVisit) => {
  const aTime = new Date(getVisitScheduledStart(a) || 0).getTime();
  const bTime = new Date(getVisitScheduledStart(b) || 0).getTime();
  return aTime - bTime;
};

export const isRunningVisit = (visit: MyShiftVisit) =>
  Boolean(visit.startedAt) &&
  !visit.endedAt &&
  visit.status === SHIFT_STATUS.RUNNING;

const isTodayShift = (visit: MyShiftVisit) => {
  if (isDateToday(getVisitScheduledStart(visit))) return true;
  if (visit.status === SHIFT_STATUS.COMPLETED) {
    return isDateToday(visit.endedAt) || isDateToday(visit.submittedAt);
  }
  return false;
};

export const getVisitAddress = (visit: MyShiftVisit) => {
  const patient = visit.patient as Record<string, string> | undefined;
  return visit.address || patient?.address || patient?.Address || '';
};

export const getNextShiftForClient = (
  visits: MyShiftVisit[],
  clientId: string
): MyShiftVisit | null => {
  const now = Date.now();
  const matches = visits
    .filter((v) => v.clientId === clientId && isActiveShift(v))
    .sort(sortByScheduledStart);

  return (
    matches.find((v) => {
      const start = getVisitScheduledStart(v);
      const t = start ? new Date(start).getTime() : 0;
      return (
        t >= now ||
        v.status === SHIFT_STATUS.RUNNING ||
        v.status === SHIFT_STATUS.PENDING_CLOCKIN
      );
    }) ?? null
  );
};

/** Next future shift for handover — excludes running/active shifts. */
export const getNextUpcomingShift = (
  visits: MyShiftVisit[]
): MyShiftVisit | null => {
  const now = Date.now();
  return (
    [...visits]
      .filter(
        (v) =>
          v.status !== SHIFT_STATUS.COMPLETED &&
          v.status !== SHIFT_STATUS.CANCELLED &&
          v.status !== SHIFT_STATUS.RUNNING &&
          !v.endedAt &&
          !v.startedAt
      )
      .sort(sortByScheduledStart)
      .find((v) => {
        const start = getVisitScheduledStart(v);
        if (!start) return false;
        return new Date(start).getTime() > now;
      }) ?? null
  );
};

export const getTodayUpcomingVisit = (
  visits: MyShiftVisit[]
): MyShiftVisit | null => {
  if (!Array.isArray(visits)) return null;
  const matches = [...visits]
    .filter(isActiveShift)
    .filter((v) => {
      if (v.status === SHIFT_STATUS.RUNNING) return true;
      const start = getVisitScheduledStart(v);
      if (!start) return false;
      return isDateToday(start);
    })
    .sort(sortByScheduledStart);

  return matches[0] ?? null;
};

/** Today's shifts for dashboard timeline — upcoming, pending, and completed. */
export const getTodayTimelineVisits = (
  visits: MyShiftVisit[],
  limit = 5
): MyShiftVisit[] =>
  Array.isArray(visits)
    ? [...visits]
        .filter(
          (v) =>
            v.status !== SHIFT_STATUS.CANCELLED &&
            isTodayShift(v) &&
            !isRunningVisit(v)
        )
        .sort(sortByScheduledStart)
        .slice(0, limit)
    : [];

/** @deprecated Use getTodayTimelineVisits */
export const getUpcomingTimelineVisits = getTodayTimelineVisits;

export const getVisitTimelineStatus = (
  visit: MyShiftVisit
): VisitTimelineStatus => {
  if (visit.status === SHIFT_STATUS.COMPLETED) {
    return 'completed';
  }
  if (visit.draft || visit.status === SHIFT_STATUS.DRAFT) {
    return 'pending';
  }
  if (visit.status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return 'pending';
  }
  const start = getVisitScheduledStart(visit);
  if (start && new Date(start).getTime() > Date.now()) {
    return 'upcoming';
  }
  return 'pending';
};

export const getTimelineVisitBadge = (
  visit: MyShiftVisit
): 'success' | 'warning' | 'neutral' => {
  const status = getVisitTimelineStatus(visit);
  if (status === 'completed') return 'neutral';
  if (status === 'pending') return 'warning';
  return 'success';
};

export const getTimelineVisitBadgeLabel = (visit: MyShiftVisit): string => {
  const status = getVisitTimelineStatus(visit);
  return i18n.t(`dashboard.timeline.${status}`, { ns: 'dsp' });
};

/** First today visit for a mobile My Shifts tab (excludes running shifts). */
export const getFirstTodayVisitForTab = (
  visits: MyShiftVisit[],
  tab: VisitTimelineStatus
): MyShiftVisit | null =>
  [...visits]
    .filter(
      (v) =>
        v.status !== SHIFT_STATUS.CANCELLED &&
        isTodayShift(v) &&
        !isRunningVisit(v) &&
        getVisitTimelineStatus(v) === tab
    )
    .sort(sortByScheduledStart)[0] ?? null;

export const getVisitClientPhone = (visit: MyShiftVisit) => {
  const patient = visit.patient as Record<string, string> | undefined;
  return (
    patient?.phone || patient?.Phone || patient?.mobile || patient?.Mobile || ''
  );
};
