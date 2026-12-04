export function normalizeScheduleTime(time: string): string {
  if (!time?.trim()) return '08:00';

  if (time.includes('T')) {
    const date = new Date(time);
    if (!Number.isNaN(date.getTime())) {
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    }
  }

  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (match) {
    return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
  }

  return time.slice(0, 5);
}

export function validateScheduleFormInput(input: {
  allowTwoToOne: boolean;
  primaryDspId: string;
  secondaryDspId: string;
}): string | null {
  if (input.allowTwoToOne) {
    if (!input.primaryDspId || !input.secondaryDspId) {
      return 'Select primary and secondary DSPs';
    }
    if (input.primaryDspId === input.secondaryDspId) {
      return 'Primary and secondary DSP must be different people';
    }
    return null;
  }

  if (!input.primaryDspId) {
    return 'Select a DSP';
  }

  return null;
}

function toMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(normalizeScheduleTime(time));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * An end time earlier than the start time (e.g. 22:00–06:00) is an overnight
 * shift that ends the next day. Matches the API's `isOvernightTimeWindow`.
 */
export function isOvernightTimeWindow(
  startTime: string,
  endTime: string
): boolean {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === null || end === null) return false;
  return end < start;
}

/** Identical start and end times describe a zero-length shift (rejected by the API). */
export function isZeroLengthTimeWindow(
  startTime: string,
  endTime: string
): boolean {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === null || end === null) return false;
  return start === end;
}

export function buildSubmitTimes(startTime: string, endTime: string) {
  return {
    startTime: normalizeScheduleTime(startTime),
    endTime: normalizeScheduleTime(endTime)
  };
}
