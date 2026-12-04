import {
  derivePauseIntervals,
  type PauseInterval,
  type ShiftLogEntry
} from './activeShiftControls';

export type VisitBreakIntervalLike = {
  type?: string | null;
  startedAt?: string | Date | null;
  endedAt?: string | Date | null;
};

export type VisitPauseSource = {
  breakIntervals?: VisitBreakIntervalLike[] | null;
  shiftLogHistory?: unknown;
  shiftLogs?: unknown;
  lunchDurationSeconds?: number | null;
  breakDurationSeconds?: number | null;
};

const toIso = (value: string | Date | null | undefined): string | null => {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const parseShiftLogsPayload = (value: unknown): ShiftLogEntry[] => {
  if (!value) return [];
  let raw: unknown = value;
  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const row = entry as Partial<ShiftLogEntry> & {
        timestamp?: string | Date;
      };
      const timestamp = toIso(row.timestamp ?? null);
      if (!timestamp || !row.status) return null;
      return {
        latitude: Number(row.latitude ?? 0),
        longitude: Number(row.longitude ?? 0),
        accuracy: Number(row.accuracy ?? 0),
        ipAddress: String(row.ipAddress ?? ''),
        timestamp,
        status: String(row.status)
      } satisfies ShiftLogEntry;
    })
    .filter((entry): entry is ShiftLogEntry => entry != null);
};

export const pauseIntervalsFromBreakIntervals = (
  intervals: VisitBreakIntervalLike[] | null | undefined
): PauseInterval[] => {
  if (!intervals?.length) return [];

  const lunchRows: PauseInterval[] = [];
  const breakRows: PauseInterval[] = [];
  const adminRows: PauseInterval[] = [];

  const ordered = [...intervals].sort((a, b) => {
    const aMs = new Date(a.startedAt ?? 0).getTime();
    const bMs = new Date(b.startedAt ?? 0).getTime();
    return aMs - bMs;
  });

  for (const row of ordered) {
    const startedAt = toIso(row.startedAt ?? null);
    const endedAt = toIso(row.endedAt ?? null);
    if (!startedAt || !endedAt) continue;
    const durationSeconds = Math.max(
      0,
      Math.floor(
        (new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000
      )
    );
    const type = String(row.type ?? '').toUpperCase();
    if (type === 'LUNCH') {
      lunchRows.push({
        kind: 'lunch',
        index: lunchRows.length + 1,
        startedAt,
        endedAt,
        durationSeconds
      });
    } else if (type === 'BREAK') {
      breakRows.push({
        kind: 'break',
        index: breakRows.length + 1,
        startedAt,
        endedAt,
        durationSeconds
      });
    } else if (type === 'ADMIN') {
      adminRows.push({
        kind: 'admin',
        index: adminRows.length + 1,
        startedAt,
        endedAt,
        durationSeconds
      });
    }
  }

  return [...lunchRows, ...breakRows, ...adminRows].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );
};

/**
 * Resolve ordered pause intervals for completed DSP/Admin visit views.
 * Prefer persisted breakIntervals, then the shift-log source that yields the
 * most pause intervals (empty history arrays must not block shiftLogs).
 */
export function resolvePauseIntervalsFromVisit(
  source: VisitPauseSource
): PauseInterval[] {
  const fromBreaks = pauseIntervalsFromBreakIntervals(source.breakIntervals);
  if (fromBreaks.length > 0) return fromBreaks;

  const fromHistory = derivePauseIntervals(
    parseShiftLogsPayload(source.shiftLogHistory)
  );
  const fromField = derivePauseIntervals(
    parseShiftLogsPayload(source.shiftLogs)
  );
  if (fromField.length > fromHistory.length) return fromField;
  if (fromHistory.length > 0) return fromHistory;
  return fromField;
}
