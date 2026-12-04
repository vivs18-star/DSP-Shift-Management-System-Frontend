import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

/**
 * Structured timing model for care plan items (mirrors UnityDspAPI
 * `care-plan-timing.util.ts`, Ticket 2.6).
 *
 * Timing is always a `frequencyKind` plus its numeric parameters; free-text
 * timing (the legacy `frequency` string) is never executed or saved.
 */

export const CARE_PLAN_INTERVAL_DAYS_MIN = 1;
export const CARE_PLAN_INTERVAL_DAYS_MAX = 365;
export const CARE_PLAN_DAY_OF_WEEK_MIN = 0;
export const CARE_PLAN_DAY_OF_WEEK_MAX = 6;

/** Supported timing options, in display order (same order as the API). */
export const CARE_PLAN_FREQUENCY_KINDS: readonly CarePlanFrequencyKind[] = [
  'ONCE_PER_SHIFT',
  'AT_SHIFT_START',
  'AT_SHIFT_END',
  'DAILY',
  'WEEKLY',
  'EVERY_X_DAYS',
  'EVERY_N_HOURS',
  'N_TIMES_PER_DAY'
];

/** 0 = Sunday … 6 = Saturday. */
export const CARE_PLAN_DAYS_OF_WEEK = [0, 1, 2, 3, 4, 5, 6] as const;

export type CarePlanTiming = {
  frequencyKind?: CarePlanFrequencyKind | string | null;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  intervalDays?: number | null;
  dayOfWeek?: number | null;
};

export type CarePlanTimingError =
  | 'unsupportedKind'
  | 'intervalHoursRequired'
  | 'timesPerDayRequired'
  | 'intervalDaysRequired'
  | 'dayOfWeekInvalid';

const KNOWN_KINDS = new Set<string>(CARE_PLAN_FREQUENCY_KINDS);

export function isCarePlanFrequencyKind(
  value: unknown
): value is CarePlanFrequencyKind {
  return typeof value === 'string' && KNOWN_KINDS.has(value);
}

function isIntInRange(value: unknown, min: number, max: number): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

/**
 * Returns why a structured timing is invalid, or null when it is valid.
 * Same rules as the API; any value outside the timing options (e.g. a
 * free-text timing) is rejected.
 */
export function validateCarePlanTiming(
  timing: CarePlanTiming
): CarePlanTimingError | null {
  const kind = timing.frequencyKind ?? 'ONCE_PER_SHIFT';
  if (!isCarePlanFrequencyKind(kind)) return 'unsupportedKind';
  switch (kind) {
    case 'EVERY_N_HOURS':
      if (timing.intervalHours == null || !(timing.intervalHours >= 1)) {
        return 'intervalHoursRequired';
      }
      return null;
    case 'N_TIMES_PER_DAY':
      if (timing.timesPerDay == null || !(timing.timesPerDay >= 1)) {
        return 'timesPerDayRequired';
      }
      return null;
    case 'EVERY_X_DAYS':
      return isIntInRange(
        timing.intervalDays,
        CARE_PLAN_INTERVAL_DAYS_MIN,
        CARE_PLAN_INTERVAL_DAYS_MAX
      )
        ? null
        : 'intervalDaysRequired';
    case 'WEEKLY':
      return timing.dayOfWeek == null ||
        isIntInRange(
          timing.dayOfWeek,
          CARE_PLAN_DAY_OF_WEEK_MIN,
          CARE_PLAN_DAY_OF_WEEK_MAX
        )
        ? null
        : 'dayOfWeekInvalid';
    default:
      return null;
  }
}

/**
 * The timing parameters that belong to a kind; the others are cleared so a
 * row never carries stale values from a previous kind.
 */
export function timingParamsForKind(
  kind: CarePlanFrequencyKind,
  timing: CarePlanTiming
): {
  intervalHours: number | undefined;
  timesPerDay: number | undefined;
  intervalDays: number | undefined;
  dayOfWeek: number | null | undefined;
} {
  return {
    intervalHours:
      kind === 'EVERY_N_HOURS' ? (timing.intervalHours ?? undefined) : undefined,
    timesPerDay:
      kind === 'N_TIMES_PER_DAY' ? (timing.timesPerDay ?? undefined) : undefined,
    intervalDays:
      kind === 'EVERY_X_DAYS' ? (timing.intervalDays ?? undefined) : undefined,
    dayOfWeek: kind === 'WEEKLY' ? (timing.dayOfWeek ?? undefined) : undefined
  };
}

const LEGACY_EVERY_X_DAYS_RE = /^\s*every\s+(\d+)\s+days?\s*$/i;
const LEGACY_SHIFT_START_RE =
  /^\s*(at\s+)?(the\s+)?(start of shift|shift start)\s*$/i;
const LEGACY_SHIFT_END_RE =
  /^\s*(at\s+)?(the\s+)?(end of shift|shift end)\s*$/i;

type LegacyTimingShape = {
  frequencyKind?: unknown;
  intervalDays?: unknown;
  /** Deprecated free-text timing still present on rows saved before 2.6. */
  frequency?: unknown;
};

/**
 * Derives structured timing from the deprecated free-text `frequency` when an
 * item has no specific structured timing (missing kind or ONCE_PER_SHIFT).
 * Recognised: "every N days", "at shift start", "at shift end" (same as the
 * API). Anything else keeps the stored kind.
 */
export function applyLegacyCarePlanTiming<T extends LegacyTimingShape>(
  item: T
): T {
  if (!item || typeof item !== 'object') return item;
  const kind = item.frequencyKind;
  if (kind != null && kind !== 'ONCE_PER_SHIFT') return item;
  const legacy = typeof item.frequency === 'string' ? item.frequency : '';
  if (!legacy.trim()) return item;

  const everyDays = LEGACY_EVERY_X_DAYS_RE.exec(legacy);
  if (everyDays) {
    const days = Number.parseInt(everyDays[1], 10);
    if (Number.isFinite(days) && days >= CARE_PLAN_INTERVAL_DAYS_MIN) {
      return {
        ...item,
        frequencyKind: 'EVERY_X_DAYS',
        intervalDays: Math.min(days, CARE_PLAN_INTERVAL_DAYS_MAX)
      };
    }
  }
  if (LEGACY_SHIFT_START_RE.test(legacy)) {
    return { ...item, frequencyKind: 'AT_SHIFT_START' };
  }
  if (LEGACY_SHIFT_END_RE.test(legacy)) {
    return { ...item, frequencyKind: 'AT_SHIFT_END' };
  }
  return item;
}

/**
 * Parses a whole-number text input; blank or non-numeric input is undefined.
 * Fractions are kept so validation can reject them with a clear message.
 */
export function parseTimingNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}
