import { SHIFT_LOG_STATE, SHIFT_STATUS } from '@constant/index';

import { findActiveShift, getShiftId } from '../MyShift/myShiftHubUtils';

import type { MyShiftVisit } from '../MyShift/myShiftHubTypes';

export type ShiftLogEntry = {
  latitude: number;
  longitude: number;
  accuracy: number;
  ipAddress: string;
  timestamp: string;
  status: string;
};

export const shiftLogsStorageKey = (visitId: string) => `shift-logs-${visitId}`;

export function readSessionShiftLogs(visitId: string): ShiftLogEntry[] {
  try {
    const raw = sessionStorage.getItem(shiftLogsStorageKey(visitId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ShiftLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function writeSessionShiftLogs(
  visitId: string,
  logs: ShiftLogEntry[]
): void {
  try {
    sessionStorage.setItem(shiftLogsStorageKey(visitId), JSON.stringify(logs));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function parseVisitShiftLogs(
  visit: MyShiftVisit | null | undefined
): ShiftLogEntry[] {
  if (!visit) return [];
  const record = visit as MyShiftVisit & {
    shiftLogs?: unknown;
    shiftLogHistory?: unknown;
  };
  const fromField = record.shiftLogs;
  if (typeof fromField === 'string') {
    try {
      const parsed = JSON.parse(fromField) as unknown;
      if (Array.isArray(parsed)) return parsed as ShiftLogEntry[];
    } catch {
      return [];
    }
  }
  if (Array.isArray(fromField)) return fromField as ShiftLogEntry[];
  if (Array.isArray(record.shiftLogHistory)) {
    return record.shiftLogHistory as ShiftLogEntry[];
  }
  return [];
}

function shiftLogDedupeKey(log: ShiftLogEntry): string | null {
  const timeMs = new Date(log.timestamp).getTime();
  if (Number.isNaN(timeMs)) return null;
  return `${log.status}_${Math.round(timeMs / 1000)}`;
}

/** Merge IDB/API logs with session backup (same policy as NewShift restore). */
export function mergeShiftLogs(
  visit: MyShiftVisit | null | undefined,
  visitId: string
): ShiftLogEntry[] {
  const sessionLogs = readSessionShiftLogs(visitId);
  const persisted = parseVisitShiftLogs(visit);
  if (sessionLogs.length === 0) return persisted;
  if (persisted.length === 0) return sessionLogs;

  const map = new Map<string, ShiftLogEntry>();
  for (const log of persisted) {
    const key = shiftLogDedupeKey(log);
    if (key) map.set(key, log);
  }
  for (const log of sessionLogs) {
    const key = shiftLogDedupeKey(log);
    if (key) map.set(key, log);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

export type ActivePauseState = {
  activeBreakStartedAt: string | null;
  activeLunchStartedAt: string | null;
  activeAdminStartedAt: string | null;
  lunchCompleted: boolean;
  completedBreakSeconds: number;
  completedLunchSeconds: number;
  completedAdminSeconds: number;
};

export type PauseIntervalKind = 'lunch' | 'break' | 'admin' | 'external2to1';

export type PauseInterval = {
  kind: PauseIntervalKind;
  /** 1-based index within kind (Lunch 1, Break 2, …) */
  index: number;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
};

const secondsBetween = (startIso: string, endIso: string): number =>
  Math.max(
    0,
    Math.floor(
      (new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000
    )
  );

/**
 * Pair LUNCH_/BREAK_ logs into ordered intervals (Lunch 1, Break 1, …).
 * Combined list is sorted by startedAt. Open intervals use nowMs for duration.
 */
export function derivePauseIntervals(
  logs: ShiftLogEntry[],
  nowMs = Date.now()
): PauseInterval[] {
  const closed: PauseInterval[] = [];
  let openLunchAt: string | null = null;
  let openBreakAt: string | null = null;
  let openAdminAt: string | null = null;
  let lunchIndex = 0;
  let breakIndex = 0;
  let adminIndex = 0;

  const ordered = [...logs].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  for (const entry of ordered) {
    switch (entry.status) {
      case SHIFT_LOG_STATE.LUNCH_START:
        if (!openLunchAt) openLunchAt = entry.timestamp;
        break;
      case SHIFT_LOG_STATE.LUNCH_END:
        if (openLunchAt) {
          lunchIndex += 1;
          closed.push({
            kind: 'lunch',
            index: lunchIndex,
            startedAt: openLunchAt,
            endedAt: entry.timestamp,
            durationSeconds: secondsBetween(openLunchAt, entry.timestamp)
          });
          openLunchAt = null;
        }
        break;
      case SHIFT_LOG_STATE.BREAK_START:
        if (!openBreakAt) openBreakAt = entry.timestamp;
        break;
      case SHIFT_LOG_STATE.BREAK_END:
        if (openBreakAt) {
          breakIndex += 1;
          closed.push({
            kind: 'break',
            index: breakIndex,
            startedAt: openBreakAt,
            endedAt: entry.timestamp,
            durationSeconds: secondsBetween(openBreakAt, entry.timestamp)
          });
          openBreakAt = null;
        }
        break;
      case SHIFT_LOG_STATE.ADMIN_START:
        if (!openAdminAt) openAdminAt = entry.timestamp;
        break;
      case SHIFT_LOG_STATE.ADMIN_END:
        if (openAdminAt) {
          adminIndex += 1;
          closed.push({
            kind: 'admin',
            index: adminIndex,
            startedAt: openAdminAt,
            endedAt: entry.timestamp,
            durationSeconds: secondsBetween(openAdminAt, entry.timestamp)
          });
          openAdminAt = null;
        }
        break;
      default:
        break;
    }
  }

  const open: PauseInterval[] = [];
  const nowIso = new Date(nowMs).toISOString();
  if (openLunchAt) {
    lunchIndex += 1;
    open.push({
      kind: 'lunch',
      index: lunchIndex,
      startedAt: openLunchAt,
      endedAt: null,
      durationSeconds: secondsBetween(openLunchAt, nowIso)
    });
  }
  if (openBreakAt) {
    breakIndex += 1;
    open.push({
      kind: 'break',
      index: breakIndex,
      startedAt: openBreakAt,
      endedAt: null,
      durationSeconds: secondsBetween(openBreakAt, nowIso)
    });
  }
  if (openAdminAt) {
    adminIndex += 1;
    open.push({
      kind: 'admin',
      index: adminIndex,
      startedAt: openAdminAt,
      endedAt: null,
      durationSeconds: secondsBetween(openAdminAt, nowIso)
    });
  }

  return [...closed, ...open].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );
}

export function derivePauseState(logs: ShiftLogEntry[]): ActivePauseState {
  const intervals = derivePauseIntervals(logs, Date.now());
  let completedLunchSeconds = 0;
  let completedBreakSeconds = 0;
  let completedAdminSeconds = 0;
  let openLunchAt: string | null = null;
  let openBreakAt: string | null = null;
  let openAdminAt: string | null = null;
  let lunchCompleted = false;

  for (const interval of intervals) {
    if (interval.kind === 'lunch') {
      if (interval.endedAt) {
        completedLunchSeconds += interval.durationSeconds;
        lunchCompleted = true;
      } else {
        openLunchAt = interval.startedAt;
      }
    } else if (interval.kind === 'break') {
      if (interval.endedAt) {
        completedBreakSeconds += interval.durationSeconds;
      } else {
        openBreakAt = interval.startedAt;
      }
    } else if (interval.kind === 'admin') {
      if (interval.endedAt) {
        completedAdminSeconds += interval.durationSeconds;
      } else {
        openAdminAt = interval.startedAt;
      }
    }
  }

  return {
    activeBreakStartedAt: openBreakAt,
    activeLunchStartedAt: openLunchAt,
    activeAdminStartedAt: openAdminAt,
    lunchCompleted,
    completedBreakSeconds,
    completedLunchSeconds,
    completedAdminSeconds
  };
}

export function appendPauseLog(
  logs: ShiftLogEntry[],
  status: string
): ShiftLogEntry[] {
  return [
    ...logs,
    {
      latitude: 0,
      longitude: 0,
      accuracy: 0,
      ipAddress: '',
      timestamp: new Date().toISOString(),
      status
    }
  ];
}

export function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getRunningShiftElapsedSeconds(
  startedAt: string | null | undefined,
  nowMs: number,
  pause: ActivePauseState
): number {
  if (!startedAt) return 0;
  const startedMs = new Date(startedAt).getTime();
  if (Number.isNaN(startedMs)) return 0;

  // Breaks run concurrently with the shift clock. Only lunch pauses worked time
  // and resumes after lunch is ended and logged.
  let elapsed = Math.floor((nowMs - startedMs) / 1000);
  elapsed -= pause.completedLunchSeconds;

  if (pause.activeLunchStartedAt) {
    elapsed -= Math.floor(
      (nowMs - new Date(pause.activeLunchStartedAt).getTime()) / 1000
    );
  }

  return Math.max(0, elapsed);
}

export function getOpenIntervalSeconds(
  startedAt: string | null,
  nowMs: number
): number {
  if (!startedAt) return 0;
  const startedMs = new Date(startedAt).getTime();
  if (Number.isNaN(startedMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
}

export function visitHasAdminTime(options: {
  isAdminOnly?: boolean | null;
  logs?: ShiftLogEntry[];
}): boolean {
  if (options.isAdminOnly) return true;
  return Boolean(
    options.logs?.some(
      (log) =>
        log.status === SHIFT_LOG_STATE.ADMIN_START ||
        log.status === SHIFT_LOG_STATE.ADMIN_END
    )
  );
}

export function resolveActiveRunningShift(
  visits: MyShiftVisit[]
): MyShiftVisit | null {
  const active = findActiveShift(visits);
  if (!active || active.status !== SHIFT_STATUS.RUNNING) return null;
  return active;
}

export { getShiftId };
