import type { ManualPauseInterval } from './timeEntryShiftLogs';
import { validateManualPauseIntervals } from './timeEntryShiftLogs';

export type TimeEntryPauseIntervalRow = {
  id: string;
  startTime: string;
  endTime: string;
};

export const createEmptyPauseIntervalRow = (): TimeEntryPauseIntervalRow => ({
  id: crypto.randomUUID(),
  startTime: '',
  endTime: ''
});

const parseTimeToMinutes = (time: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

export const resolveTimeOnShift = (
  shiftStartedAt: string,
  shiftEndedAt: string,
  timeHHMM: string
): Date | null => {
  const startMs = new Date(shiftStartedAt).getTime();
  const endMs = new Date(shiftEndedAt).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;

  const match = /^(\d{1,2}):(\d{2})$/.exec(timeHHMM.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  const shiftStartDate = new Date(shiftStartedAt);
  for (let dayOffset = 0; dayOffset <= 2; dayOffset += 1) {
    const candidate = new Date(shiftStartDate);
    candidate.setDate(candidate.getDate() + dayOffset);
    candidate.setHours(hours, minutes, 0, 0);
    const candidateMs = candidate.getTime();
    if (candidateMs >= startMs && candidateMs <= endMs) {
      return candidate;
    }
  }

  return null;
};

export const hasPartialPauseIntervalRows = (
  rows: TimeEntryPauseIntervalRow[]
): boolean =>
  rows.some(
    (row) =>
      (row.startTime.trim() && !row.endTime.trim()) ||
      (!row.startTime.trim() && row.endTime.trim())
  );

export const getCompletePauseIntervalRows = (
  rows: TimeEntryPauseIntervalRow[]
): TimeEntryPauseIntervalRow[] =>
  rows.filter((row) => row.startTime.trim() && row.endTime.trim());

export type PauseIntervalValidationKey =
  | 'intervalPartial'
  | 'invalidPauseTimes'
  | 'pauseEndBeforeStart'
  | 'pauseOutsideShift'
  | 'pauseOverlap';

export const validatePauseIntervalRow = (
  row: TimeEntryPauseIntervalRow,
  shiftStartedAt: string,
  shiftEndedAt: string
): PauseIntervalValidationKey | null => {
  const hasStart = Boolean(row.startTime.trim());
  const hasEnd = Boolean(row.endTime.trim());
  if (!hasStart && !hasEnd) return null;
  if (hasStart !== hasEnd) return 'intervalPartial';

  const startMinutes = parseTimeToMinutes(row.startTime);
  const endMinutes = parseTimeToMinutes(row.endTime);
  if (startMinutes == null || endMinutes == null) {
    return 'invalidPauseTimes';
  }
  if (endMinutes <= startMinutes) {
    return 'pauseEndBeforeStart';
  }

  if (!shiftStartedAt || !shiftEndedAt) return null;

  const startedAt = resolveTimeOnShift(
    shiftStartedAt,
    shiftEndedAt,
    row.startTime
  );
  const endedAt = resolveTimeOnShift(
    shiftStartedAt,
    shiftEndedAt,
    row.endTime
  );
  if (!startedAt || !endedAt) {
    return 'pauseOutsideShift';
  }
  if (endedAt.getTime() <= startedAt.getTime()) {
    return 'pauseEndBeforeStart';
  }

  return null;
};

export const getPauseIntervalRowErrors = (
  rows: TimeEntryPauseIntervalRow[],
  shiftStartedAt: string,
  shiftEndedAt: string
): Record<string, PauseIntervalValidationKey> => {
  const errors: Record<string, PauseIntervalValidationKey> = {};

  for (const row of rows) {
    const rowError = validatePauseIntervalRow(
      row,
      shiftStartedAt,
      shiftEndedAt
    );
    if (rowError) {
      errors[row.id] = rowError;
    }
  }

  const validRows = rows.filter(
    (row) =>
      !errors[row.id] &&
      row.startTime.trim() &&
      row.endTime.trim()
  );

  const resolved = validRows
    .map((row) => {
      const startedAt = resolveTimeOnShift(
        shiftStartedAt,
        shiftEndedAt,
        row.startTime
      );
      const endedAt = resolveTimeOnShift(
        shiftStartedAt,
        shiftEndedAt,
        row.endTime
      );
      if (!startedAt || !endedAt) return null;
      return { id: row.id, startMs: startedAt.getTime(), endMs: endedAt.getTime() };
    })
    .filter(
      (entry): entry is { id: string; startMs: number; endMs: number } =>
        entry !== null
    )
    .sort((a, b) => a.startMs - b.startMs);

  for (let index = 1; index < resolved.length; index += 1) {
    if (resolved[index].startMs < resolved[index - 1].endMs) {
      errors[resolved[index].id] = 'pauseOverlap';
      errors[resolved[index - 1].id] = 'pauseOverlap';
    }
  }

  return errors;
};

export const sumLunchSecondsFromRows = (
  rows: TimeEntryPauseIntervalRow[],
  shiftStartedAt: string,
  shiftEndedAt: string
): number => {
  if (!shiftStartedAt || !shiftEndedAt) return 0;

  let total = 0;
  for (const row of getCompletePauseIntervalRows(rows)) {
    if (
      validatePauseIntervalRow(row, shiftStartedAt, shiftEndedAt) !== null
    ) {
      continue;
    }

    const startedAt = resolveTimeOnShift(
      shiftStartedAt,
      shiftEndedAt,
      row.startTime
    );
    const endedAt = resolveTimeOnShift(
      shiftStartedAt,
      shiftEndedAt,
      row.endTime
    );
    if (!startedAt || !endedAt) continue;

    total += Math.max(
      0,
      Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000)
    );
  }

  return total;
};

export const computeTimeEntryWorkedSeconds = (
  shiftStartedAt: string,
  shiftEndedAt: string,
  lunchRows: TimeEntryPauseIntervalRow[]
): number => {
  const startMs = new Date(shiftStartedAt).getTime();
  const endMs = new Date(shiftEndedAt).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 0;
  }

  const grossSeconds = Math.floor((endMs - startMs) / 1000);
  const lunchSeconds = sumLunchSecondsFromRows(
    lunchRows,
    shiftStartedAt,
    shiftEndedAt
  );

  return Math.max(0, grossSeconds - lunchSeconds);
};

export const rowsToManualPauseIntervals = (
  rows: TimeEntryPauseIntervalRow[],
  kind: ManualPauseInterval['kind'],
  shiftStartedAt: string,
  shiftEndedAt: string
): { intervals: ManualPauseInterval[]; error: string | null } => {
  const completeRows = getCompletePauseIntervalRows(rows);
  const intervals: ManualPauseInterval[] = [];

  for (const row of completeRows) {
    const startMinutes = parseTimeToMinutes(row.startTime);
    const endMinutes = parseTimeToMinutes(row.endTime);
    if (startMinutes == null || endMinutes == null) {
      return { intervals: [], error: 'invalidPauseTimes' };
    }
    if (endMinutes <= startMinutes) {
      return { intervals: [], error: 'pauseEndBeforeStart' };
    }

    const startedAt = resolveTimeOnShift(
      shiftStartedAt,
      shiftEndedAt,
      row.startTime
    );
    const endedAt = resolveTimeOnShift(
      shiftStartedAt,
      shiftEndedAt,
      row.endTime
    );
    if (!startedAt || !endedAt) {
      return { intervals: [], error: 'pauseOutsideShift' };
    }
    if (endedAt.getTime() <= startedAt.getTime()) {
      return { intervals: [], error: 'pauseEndBeforeStart' };
    }

    intervals.push({
      id: row.id,
      kind,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString()
    });
  }

  return { intervals, error: null };
};

export const getCrossPauseOverlapError = (
  lunchRows: TimeEntryPauseIntervalRow[],
  breakRows: TimeEntryPauseIntervalRow[],
  shiftStartedAt: string,
  shiftEndedAt: string
): PauseIntervalValidationKey | null => {
  if (!shiftStartedAt || !shiftEndedAt) return null;

  const lunchResult = rowsToManualPauseIntervals(
    lunchRows,
    'lunch',
    shiftStartedAt,
    shiftEndedAt
  );
  if (lunchResult.error) return null;

  const breakResult = rowsToManualPauseIntervals(
    breakRows,
    'break',
    shiftStartedAt,
    shiftEndedAt
  );
  if (breakResult.error) return null;

  const combined = [...lunchResult.intervals, ...breakResult.intervals];
  if (combined.length === 0) return null;

  return validateManualPauseIntervals(
    combined,
    shiftStartedAt,
    shiftEndedAt
  ) as PauseIntervalValidationKey | null;
};

export const validateTimeEntryPauseIntervals = (
  lunchRows: TimeEntryPauseIntervalRow[],
  breakRows: TimeEntryPauseIntervalRow[],
  shiftStartedAt: string,
  shiftEndedAt: string
): string | null => {
  if (hasPartialPauseIntervalRows(lunchRows)) {
    return 'intervalPartial';
  }
  if (hasPartialPauseIntervalRows(breakRows)) {
    return 'intervalPartial';
  }

  const lunchResult = rowsToManualPauseIntervals(
    lunchRows,
    'lunch',
    shiftStartedAt,
    shiftEndedAt
  );
  if (lunchResult.error) return lunchResult.error;

  const breakResult = rowsToManualPauseIntervals(
    breakRows,
    'break',
    shiftStartedAt,
    shiftEndedAt
  );
  if (breakResult.error) return breakResult.error;

  const combined = [...lunchResult.intervals, ...breakResult.intervals];
  if (combined.length === 0) return null;

  return validateManualPauseIntervals(
    combined,
    shiftStartedAt,
    shiftEndedAt
  );
};

export const buildManualPauseIntervalsFromRows = (
  lunchRows: TimeEntryPauseIntervalRow[],
  breakRows: TimeEntryPauseIntervalRow[],
  shiftStartedAt: string,
  shiftEndedAt: string
): {
  lunchIntervals: ManualPauseInterval[];
  breakIntervals: ManualPauseInterval[];
  error: string | null;
} => {
  const lunchResult = rowsToManualPauseIntervals(
    lunchRows,
    'lunch',
    shiftStartedAt,
    shiftEndedAt
  );
  if (lunchResult.error) {
    return {
      lunchIntervals: [],
      breakIntervals: [],
      error: lunchResult.error
    };
  }

  const breakResult = rowsToManualPauseIntervals(
    breakRows,
    'break',
    shiftStartedAt,
    shiftEndedAt
  );
  if (breakResult.error) {
    return {
      lunchIntervals: [],
      breakIntervals: [],
      error: breakResult.error
    };
  }

  const combined = [...lunchResult.intervals, ...breakResult.intervals];
  const overlapError =
    combined.length > 0
      ? validateManualPauseIntervals(
          combined,
          shiftStartedAt,
          shiftEndedAt
        )
      : null;

  if (overlapError) {
    return {
      lunchIntervals: [],
      breakIntervals: [],
      error: overlapError
    };
  }

  return {
    lunchIntervals: lunchResult.intervals,
    breakIntervals: breakResult.intervals,
    error: null
  };
};
