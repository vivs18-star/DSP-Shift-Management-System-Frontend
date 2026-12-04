import { SHIFT_LOG_STATE } from '@constant/index';

import type { ShiftLogEntry } from '@features/Caregiver/shared/activeShiftControls';

export type ManualPauseInterval = {
  id: string;
  kind: 'lunch' | 'break';
  startedAt: string;
  endedAt: string;
};

type BuildTimeEntryShiftLogsParams = {
  startedAt: string;
  endedAt: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracy?: number;
  lunchIntervals: ManualPauseInterval[];
  breakIntervals: ManualPauseInterval[];
};

const logCoords = (
  latitude?: number,
  longitude?: number,
  gpsAccuracy?: number
) => ({
  latitude: latitude ?? 0,
  longitude: longitude ?? 0,
  accuracy: gpsAccuracy ?? 0,
  ipAddress: ''
});

export function buildTimeEntryShiftLogs(
  params: BuildTimeEntryShiftLogsParams
): ShiftLogEntry[] {
  const coords = logCoords(
    params.latitude,
    params.longitude,
    params.gpsAccuracy
  );
  const logs: ShiftLogEntry[] = [
    {
      ...coords,
      status: SHIFT_LOG_STATE.START,
      timestamp: params.startedAt
    }
  ];

  const appendPause = (
    kind: ManualPauseInterval['kind'],
    interval: ManualPauseInterval
  ) => {
    const startStatus =
      kind === 'lunch'
        ? SHIFT_LOG_STATE.LUNCH_START
        : SHIFT_LOG_STATE.BREAK_START;
    const endStatus =
      kind === 'lunch' ? SHIFT_LOG_STATE.LUNCH_END : SHIFT_LOG_STATE.BREAK_END;
    logs.push({
      ...coords,
      status: startStatus,
      timestamp: interval.startedAt
    });
    logs.push({
      ...coords,
      status: endStatus,
      timestamp: interval.endedAt
    });
  };

  params.lunchIntervals.forEach((interval) => appendPause('lunch', interval));
  params.breakIntervals.forEach((interval) => appendPause('break', interval));

  logs.push({
    ...coords,
    status: SHIFT_LOG_STATE.END,
    timestamp: params.endedAt
  });

  return logs.sort(
    (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

export function appendTimeEntryLunchBreakNotes(
  notes: string,
  lunchText: string,
  breakText: string
): string {
  const lunch = lunchText.trim();
  const breakDetails = breakText.trim();
  const lines: string[] = [];
  if (lunch) lines.push(`Lunch: ${lunch}`);
  if (breakDetails) lines.push(`Break: ${breakDetails}`);
  if (!lines.length) return notes;

  const block = lines.join('\n');
  const trimmedNotes = notes.trim();
  if (trimmedNotes.includes(block)) return trimmedNotes;
  return trimmedNotes ? `${trimmedNotes}\n\n${block}` : block;
}

export function validateManualPauseIntervals(
  intervals: ManualPauseInterval[],
  shiftStart: string,
  shiftEnd: string
): string | null {
  const startMs = new Date(shiftStart).getTime();
  const endMs = new Date(shiftEnd).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return 'invalidShiftTimes';
  }

  for (const interval of intervals) {
    const pauseStart = new Date(interval.startedAt).getTime();
    const pauseEnd = new Date(interval.endedAt).getTime();
    if (!Number.isFinite(pauseStart) || !Number.isFinite(pauseEnd)) {
      return 'invalidPauseTimes';
    }
    if (pauseEnd <= pauseStart) {
      return 'pauseEndBeforeStart';
    }
    if (pauseStart < startMs || pauseEnd > endMs) {
      return 'pauseOutsideShift';
    }
  }

  const sorted = [...intervals].sort(
    (a, b) =>
      new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );
  for (let i = 1; i < sorted.length; i += 1) {
    const prevEnd = new Date(sorted[i - 1].endedAt).getTime();
    const nextStart = new Date(sorted[i].startedAt).getTime();
    if (nextStart < prevEnd) {
      return 'pauseOverlap';
    }
  }

  return null;
}
