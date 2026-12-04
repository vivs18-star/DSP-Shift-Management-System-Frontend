import { SHIFT_LOG_STATE, SHIFT_STATUS } from '@constant/index';
import moment from 'moment';

import { formatTime12Hour } from '@/helper/dateUtils';
import { getPreferredTimezone } from '@/helper/preferredTimezone';
import i18n from '@/i18n';
import type { ShiftLogType } from '@/types';

import type {
  BuildTimelineParams,
  MyShiftClientSummary,
  MyShiftTimelineItem,
  MyShiftTimelineKind,
  MyShiftTimelineStatus,
  MyShiftTodayStats,
  MyShiftVisit
} from './myShiftHubTypes';
import type { IClient } from '@api/types/patient.dto';
import type { TFunction } from 'i18next';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TERMINAL_SHIFT_STATUSES = new Set<string>([
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.REJECTED,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.IN_REVIEW
]);

export const getShiftId = (shift: MyShiftVisit): string | null => {
  if (!shift.id) return null;
  const id = String(shift.id);
  return UUID_PATTERN.test(id) ? id : null;
};

const isOngoingShiftStatus = (status?: string | null): boolean =>
  status === SHIFT_STATUS.RUNNING || status === SHIFT_STATUS.PENDING_CLOCKIN;

export const isRunningShift = (shift: MyShiftVisit): boolean => {
  const shiftId = getShiftId(shift);
  return (
    Boolean(shiftId) &&
    Boolean(shift.startedAt) &&
    !shift.endedAt &&
    isOngoingShiftStatus(shift.status)
  );
};

const STALE_SHIFT_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours

export const isStaleRunningShift = (shift: MyShiftVisit): boolean => {
  if (!isRunningShift(shift)) return false;
  if (!shift.startedAt) return false;
  const elapsedMs = Date.now() - new Date(shift.startedAt).getTime();
  return elapsedMs > STALE_SHIFT_THRESHOLD_MS;
};

export const findActiveShift = (
  visits: MyShiftVisit[]
): MyShiftVisit | undefined => {
  if (!Array.isArray(visits)) return undefined;
  const ongoing = visits.filter(isRunningShift);
  if (ongoing.length === 0) return undefined;

  const sortByStartedAtDesc = (a: MyShiftVisit, b: MyShiftVisit) =>
    new Date(b.startedAt!).getTime() - new Date(a.startedAt!).getTime();

  const running = ongoing.filter(
    (visit) => visit.status === SHIFT_STATUS.RUNNING
  );
  if (running.length > 0) {
    return [...running].sort(sortByStartedAtDesc)[0];
  }

  return [...ongoing].sort(sortByStartedAtDesc)[0];
};

export const isDraftShift = (visit: MyShiftVisit): boolean => {
  if (visit.status === SHIFT_STATUS.DRAFT) return true;
  // IndexedDB may store draft as 0/1; treat any truthy value as draft.
  if (visit.draft) return true;
  return false;
};

const parseTimestamp = (value?: string | null): number | null => {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

export const getVisitScheduleTimestamp = (
  visit: MyShiftVisit | null | undefined
): number | null => {
  if (!visit) return null;
  return (
    parseTimestamp(visit.scheduledStartAt) ??
    parseTimestamp(visit.startedAt) ??
    parseTimestamp(visit.submittedAt) ??
    parseTimestamp(visit.createdAt)
  );
};

export const isVisitOnLocalDay = (
  visit: MyShiftVisit,
  day: moment.MomentInput = moment()
): boolean => {
  const scheduleTs = getVisitScheduleTimestamp(visit);
  if (scheduleTs == null) return false;
  const timezone = getPreferredTimezone();
  const dayKey =
    typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? day
      : moment(day).tz(timezone).format('YYYY-MM-DD');
  return moment(scheduleTs).tz(timezone).format('YYYY-MM-DD') === dayKey;
};

export const filterVisitsForLocalDay = (
  visits: MyShiftVisit[],
  day: moment.MomentInput = moment()
): MyShiftVisit[] => visits.filter((visit) => isVisitOnLocalDay(visit, day));

const buildClientName = (visit: MyShiftVisit): string => {
  if (visit.clientName?.trim()) return visit.clientName.trim();
  const patient = visit.patient;
  if (patient) {
    const first = patient.firstName ?? patient.first_name ?? '';
    const last = patient.lastName ?? patient.last_name ?? '';
    const combined = `${first} ${last}`.trim();
    if (combined) return combined;
  }
  return i18n.t('calendar.clientFallback', { ns: 'dsp' });
};

export const resolveClientSummaryFromVisit = (
  visit: MyShiftVisit,
  clientsById?: Record<string, MyShiftClientSummary>
): MyShiftClientSummary | null => {
  const clientId = visit.clientId ? String(visit.clientId) : null;
  if (!clientId) return null;

  const cached = clientsById?.[clientId];
  if (cached) return cached;

  const patient = visit.patient;
  const fullName = buildClientName(visit);
  const [fallbackFirst = '', ...rest] = fullName.split(' ');

  return {
    clientId,
    firstName: patient?.firstName ?? patient?.first_name ?? fallbackFirst,
    lastName: patient?.lastName ?? patient?.last_name ?? rest.join(' '),
    address: patient?.address ?? patient?.Address,
    phone: patient?.phone,
    primaryContactName:
      patient?.primaryContactName ?? patient?.primary_contact_name ?? null,
    primaryContactPhone:
      patient?.primaryContactPhone ?? patient?.primary_contact_phone ?? null,
    profileImageFileId:
      patient?.profileImageFileId ?? patient?.profile_image_file_id ?? null
  };
};

export const findCurrentClientSummary = (
  visits: MyShiftVisit[],
  clientsById?: Record<string, MyShiftClientSummary>
): MyShiftClientSummary | null => {
  const activeShift = findActiveShift(visits);
  if (!activeShift) return null;
  return resolveClientSummaryFromVisit(activeShift, clientsById);
};

const isUpcomingVisitCandidate = (
  visit: MyShiftVisit,
  nowMs: number,
  activeShift?: MyShiftVisit
): boolean => {
  if (visit.status === SHIFT_STATUS.CANCELLED) return false;
  if (
    visit.status === SHIFT_STATUS.RUNNING &&
    Boolean(visit.startedAt) &&
    !visit.endedAt
  ) {
    return false;
  }
  if (
    activeShift?.id != null &&
    visit.id != null &&
    visit.id === activeShift.id
  ) {
    return false;
  }
  if (visit.status && TERMINAL_SHIFT_STATUSES.has(visit.status)) return false;

  const scheduleTs = getVisitScheduleTimestamp(visit);
  if (scheduleTs == null) return false;

  // Saved drafts without a scheduled start are incomplete — not upcoming visits.
  if (isDraftShift(visit) && !visit.scheduledStartAt) return false;

  if (visit.status === SHIFT_STATUS.PENDING_CLOCKIN || isDraftShift(visit)) {
    return (
      scheduleTs >=
      moment(nowMs).tz(getPreferredTimezone()).startOf('day').valueOf()
    );
  }

  return scheduleTs >= nowMs;
};

export const findUpcomingVisit = (
  visits: MyShiftVisit[],
  now: Date = new Date()
): MyShiftVisit | undefined => {
  const nowMs = now.getTime();
  const activeShift = findActiveShift(visits);

  return [...visits]
    .filter((visit) => isUpcomingVisitCandidate(visit, nowMs, activeShift))
    .sort(
      (a, b) =>
        (getVisitScheduleTimestamp(a) ?? Number.MAX_SAFE_INTEGER) -
        (getVisitScheduleTimestamp(b) ?? Number.MAX_SAFE_INTEGER)
    )[0];
};

export const findUpcomingClientSummary = (
  visits: MyShiftVisit[],
  clientsById?: Record<string, MyShiftClientSummary>,
  now: Date = new Date()
): MyShiftClientSummary | null => {
  const upcomingVisit = findUpcomingVisit(visits, now);
  if (!upcomingVisit) return null;
  return resolveClientSummaryFromVisit(upcomingVisit, clientsById);
};

const getVisitDurationHours = (visit: MyShiftVisit): number => {
  const startMs = parseTimestamp(visit.startedAt);
  const endMs = parseTimestamp(visit.endedAt) ?? Date.now();
  if (startMs == null || endMs <= startMs) return 0;
  return (endMs - startMs) / (1000 * 60 * 60);
};

const getScheduledDurationHours = (visit: MyShiftVisit): number => {
  const startMs =
    parseTimestamp(visit.scheduledStartAt) ?? parseTimestamp(visit.startedAt);
  const endMs =
    parseTimestamp(visit.scheduledEndAt) ?? parseTimestamp(visit.endedAt);
  if (startMs == null || endMs == null || endMs <= startMs) return 0;
  return (endMs - startMs) / (1000 * 60 * 60);
};

export const deriveAllTimeHours = (visits: MyShiftVisit[]): number => {
  const total = visits.reduce(
    (sum, visit) => sum + getVisitDurationHours(visit),
    0
  );
  return Number(total.toFixed(2));
};

export const deriveTodayVisitHours = (
  visits: MyShiftVisit[],
  day: moment.MomentInput = moment()
): number => {
  const total = filterVisitsForLocalDay(visits, day)
    .filter((visit) => visit.status !== SHIFT_STATUS.CANCELLED && !visit.draft)
    .reduce((sum, visit) => {
      const actualHours = getVisitDurationHours(visit);
      if (actualHours > 0) return sum + actualHours;
      return sum + getScheduledDurationHours(visit);
    }, 0);

  return Number(total.toFixed(2));
};

export const deriveTodayStats = (
  visits: MyShiftVisit[],
  dashboard?: MyShiftTodayStats['dashboard'] | null,
  day: moment.MomentInput = moment()
): MyShiftTodayStats => {
  const todayVisits = filterVisitsForLocalDay(visits, day);
  const completedToday = todayVisits.filter(
    (visit) =>
      visit.status === SHIFT_STATUS.COMPLETED ||
      visit.status === SHIFT_STATUS.APPROVED ||
      Boolean(visit.endedAt)
  ).length;

  const scheduledToday = todayVisits.filter(
    (visit) => visit.status !== SHIFT_STATUS.CANCELLED && !visit.draft
  ).length;

  const hoursWorkedToday = todayVisits.reduce(
    (total, visit) => total + getVisitDurationHours(visit),
    0
  );

  return {
    scheduledToday,
    completedToday,
    hoursWorkedToday: Number(hoursWorkedToday.toFixed(2)),
    ...(dashboard ? { dashboard } : {})
  };
};

export const getElapsedDurationMs = (
  startedAt: string | undefined,
  nowMs: number = Date.now()
): number => {
  const startMs = parseTimestamp(startedAt);
  if (startMs == null || nowMs <= startMs) return 0;
  return nowMs - startMs;
};

export const formatElapsedDuration = (
  startedAt: string | undefined,
  nowMs: number = Date.now()
): string => {
  const elapsedMs = getElapsedDurationMs(startedAt, nowMs);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
};

type ShiftMilestoneDef = {
  id: string;
  kind: MyShiftTimelineKind;
  label: string;
  subtitle: string;
  logStatus?: (typeof SHIFT_LOG_STATE)[keyof typeof SHIFT_LOG_STATE];
  useStartedAt?: boolean;
  useEndedAt?: boolean;
  alwaysVisible?: boolean;
};

const SHIFT_MILESTONES: ShiftMilestoneDef[] = [
  {
    id: 'shift_start',
    kind: 'shift_start',
    label: 'Shift Started',
    subtitle: 'Clock in',
    useStartedAt: true,
    alwaysVisible: true
  },
  {
    id: 'lunch_start',
    kind: 'lunch_start',
    label: 'Lunch Break Started',
    subtitle: 'Start lunch',
    logStatus: SHIFT_LOG_STATE.LUNCH_START
  },
  {
    id: 'lunch_end',
    kind: 'lunch_end',
    label: 'Lunch Break Ended',
    subtitle: 'Resume shift',
    logStatus: SHIFT_LOG_STATE.LUNCH_END
  },
  {
    id: 'break_start',
    kind: 'break_start',
    label: 'Break Started',
    subtitle: 'Start break',
    logStatus: SHIFT_LOG_STATE.BREAK_START
  },
  {
    id: 'break_end',
    kind: 'break_end',
    label: 'Break Ended',
    subtitle: 'Resume shift',
    logStatus: SHIFT_LOG_STATE.BREAK_END
  },
  {
    id: 'shift_end',
    kind: 'shift_end',
    label: 'Shift Ended',
    subtitle: 'Clock out',
    useEndedAt: true,
    logStatus: SHIFT_LOG_STATE.END
  }
];

const parseShiftLogs = (value: unknown): ShiftLogType[] => {
  if (!value) return [];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? (parsed as ShiftLogType[]) : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? (value as ShiftLogType[]) : [];
};

const findLogTimestamp = (
  logs: ShiftLogType[],
  status: string
): number | null => {
  const match = [...logs]
    .filter((log) => log.status === status && log.timestamp)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )[0];
  return match ? parseTimestamp(match.timestamp) : null;
};

const getMilestoneTimestamp = (
  shift: MyShiftVisit | undefined,
  logs: ShiftLogType[],
  milestone: ShiftMilestoneDef
): number | null => {
  if (milestone.useStartedAt) {
    return parseTimestamp(shift?.startedAt);
  }
  if (milestone.useEndedAt) {
    return (
      parseTimestamp(shift?.endedAt) ??
      findLogTimestamp(logs, SHIFT_LOG_STATE.END)
    );
  }
  if (milestone.logStatus) {
    return findLogTimestamp(logs, milestone.logStatus);
  }
  return null;
};

const resolveMilestoneStatus = (
  shift: MyShiftVisit | undefined,
  logs: ShiftLogType[],
  milestone: ShiftMilestoneDef
): MyShiftTimelineStatus => {
  const timestamp = getMilestoneTimestamp(shift, logs, milestone);
  const ongoing = Boolean(shift && isRunningShift(shift));
  const hasStarted = Boolean(shift?.startedAt);

  if (milestone.kind === 'shift_start') {
    if (!hasStarted) return 'upcoming';
    if (ongoing) return 'in_progress';
    return timestamp ? 'completed' : 'upcoming';
  }

  if (milestone.kind === 'shift_end') {
    if (timestamp) return 'completed';
    return 'upcoming';
  }

  if (
    milestone.kind === 'lunch_start' &&
    findLogTimestamp(logs, SHIFT_LOG_STATE.LUNCH_START) &&
    !findLogTimestamp(logs, SHIFT_LOG_STATE.LUNCH_END)
  ) {
    return 'in_progress';
  }

  if (milestone.kind === 'break_start') {
    const breakStart = findLogTimestamp(logs, SHIFT_LOG_STATE.BREAK_START);
    const breakEnd = findLogTimestamp(logs, SHIFT_LOG_STATE.BREAK_END);
    if (breakStart && !breakEnd) return 'in_progress';
    if (breakStart) return 'completed';
  }

  if (milestone.kind === 'break_end') {
    if (findLogTimestamp(logs, SHIFT_LOG_STATE.BREAK_END)) return 'completed';
    return 'upcoming';
  }

  if (timestamp) return 'completed';

  if (!hasStarted) return 'upcoming';

  return 'upcoming';
};

const isMilestoneVisible = (
  milestone: ShiftMilestoneDef,
  status: MyShiftTimelineStatus
): boolean => {
  if (milestone.alwaysVisible) return true;
  return status === 'completed' || status === 'in_progress';
};

const getMilestoneDisplayTimestamp = (
  shift: MyShiftVisit | undefined,
  logs: ShiftLogType[],
  milestone: ShiftMilestoneDef
): number | null => {
  const timestamp = getMilestoneTimestamp(shift, logs, milestone);
  if (timestamp) return timestamp;

  if (milestone.kind === 'shift_start') {
    return parseTimestamp(shift?.scheduledStartAt);
  }

  return null;
};

export const findTodayShiftForTimeline = (
  visits: MyShiftVisit[],
  activeShift?: MyShiftVisit,
  day: moment.MomentInput = moment()
): MyShiftVisit | undefined => {
  if (activeShift) return activeShift;

  const todayVisits = filterVisitsForLocalDay(visits, day);
  const completedToday = [...todayVisits]
    .filter(
      (visit) =>
        Boolean(visit.endedAt) ||
        visit.status === SHIFT_STATUS.COMPLETED ||
        visit.status === SHIFT_STATUS.APPROVED
    )
    .sort(
      (a, b) =>
        (parseTimestamp(b.endedAt) ?? parseTimestamp(b.startedAt) ?? 0) -
        (parseTimestamp(a.endedAt) ?? parseTimestamp(a.startedAt) ?? 0)
    );

  if (completedToday[0]) return completedToday[0];

  return [...todayVisits]
    .filter((visit) => visit.status !== SHIFT_STATUS.CANCELLED)
    .sort(
      (a, b) =>
        (getVisitScheduleTimestamp(a) ?? Number.MAX_SAFE_INTEGER) -
        (getVisitScheduleTimestamp(b) ?? Number.MAX_SAFE_INTEGER)
    )[0];
};

export const buildShiftActivityTimeline = (
  shift: MyShiftVisit | undefined,
  now: Date = new Date()
): MyShiftTimelineItem[] => {
  const logs = parseShiftLogs(shift?.shiftLogs);
  const nowMs = now.getTime();

  return SHIFT_MILESTONES.flatMap((milestone, index) => {
    const timestamp = getMilestoneDisplayTimestamp(shift, logs, milestone);
    const status = resolveMilestoneStatus(shift, logs, milestone);
    if (!isMilestoneVisible(milestone, status)) return [];

    const timeLabel = timestamp
      ? formatTime12Hour(new Date(timestamp).toISOString())
      : '—';

    return [
      {
        id: milestone.id,
        kind: milestone.kind,
        label: milestone.label,
        subtitle: milestone.subtitle,
        timeLabel,
        status,
        sortTime: timestamp ?? nowMs + index
      }
    ];
  }).sort((a, b) => a.sortTime - b.sortTime);
};

export const buildTodayTimeline = ({
  activeShift,
  todayVisits = [],
  now = new Date()
}: BuildTimelineParams): MyShiftTimelineItem[] => {
  const shift = findTodayShiftForTimeline(todayVisits, activeShift, now);
  if (!shift && todayVisits.length === 0) {
    return [];
  }
  return buildShiftActivityTimeline(shift, now);
};

export const getClientInitials = (client: MyShiftClientSummary): string => {
  const first = client.firstName?.trim().charAt(0) ?? '';
  const last = client.lastName?.trim().charAt(0) ?? '';
  const initials = `${first}${last}`.toUpperCase();
  return initials || '?';
};

/** Shared across MyShift and Main so both surfaces resolve client display data identically. */
export const buildClientSummaryMap = (
  clients: IClient[]
): Record<string, MyShiftClientSummary> => {
  if (!Array.isArray(clients)) return {};
  return Object.fromEntries(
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
};

export const formatPrimaryContactLine = (
  client: MyShiftClientSummary,
  t: TFunction<'dsp'>
): string => {
  const name = client.primaryContactName?.trim();
  return name
    ? t('myShift.primaryContact', { name })
    : t('myShift.primaryContactUnavailable');
};

export const formatServiceLabel = (
  visit: MyShiftVisit | undefined,
  t: TFunction<'dsp'>
): string => {
  const raw = visit?.serviceType?.trim();
  return raw || t('myShift.personalCare');
};
