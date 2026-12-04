/**
 * QA switch for the Current Shift page's error fallbacks (#1076).
 *
 * The page keeps a render failure inside the failing part: each section has
 * its own error boundary, and the route has one inside the sidebar and top
 * bar. A QA account never makes a section crash, so those fallbacks cannot be
 * seen on a deployed build. Opening `/dsp/current-shift?qaCurrentShiftCrash=<target>`
 * makes that part throw while rendering:
 *
 * - `list` — the Shifts list (No active shift view): the "Your shifts could
 *            not be shown right now" card replaces it, everything else stays.
 * - `form` — the live shift form (only while clocked in): the "This shift
 *            could not be shown right now" card replaces it.
 * - `page` — the whole page content: the route's error screen shows inside
 *            the sidebar and top bar, which stay on screen.
 *
 * Read from the URL on every render, never stored: removing the parameter
 * (or any other value) shows the real page again.
 *
 * Inert in production: ignored when the build's environment
 * (`VITE_SENTRY_ENVIRONMENT`) is `production`.
 */
export const CURRENT_SHIFT_QA_CRASH_PARAM = 'qaCurrentShiftCrash';

export const CURRENT_SHIFT_QA_CRASH_TARGETS = ['list', 'form', 'page'] as const;

export type CurrentShiftQaCrashTarget =
  (typeof CURRENT_SHIFT_QA_CRASH_TARGETS)[number];

export function getCurrentShiftQaCrashTarget(
  search: string | URLSearchParams | null | undefined,
  environment: string | null | undefined
): CurrentShiftQaCrashTarget | null {
  try {
    if ((environment ?? '').trim().toLowerCase() === 'production') return null;
    const params =
      search instanceof URLSearchParams
        ? search
        : new URLSearchParams(search ?? '');
    const value = params
      .get(CURRENT_SHIFT_QA_CRASH_PARAM)
      ?.trim()
      .toLowerCase();
    if (!value) return null;
    return (CURRENT_SHIFT_QA_CRASH_TARGETS as readonly string[]).includes(value)
      ? (value as CurrentShiftQaCrashTarget)
      : null;
  } catch {
    return null;
  }
}

/** The error thrown by the QA switch, labelled so it is obvious in logs. */
export class CurrentShiftQaCrashError extends Error {
  constructor(target: CurrentShiftQaCrashTarget) {
    super(`QA forced crash (${CURRENT_SHIFT_QA_CRASH_PARAM}=${target})`);
    this.name = 'CurrentShiftQaCrashError';
  }
}

/** Throws during render when the switch targets `target`. */
export function throwIfCurrentShiftQaCrash(
  active: CurrentShiftQaCrashTarget | null,
  target: CurrentShiftQaCrashTarget
): void {
  if (active === target) throw new CurrentShiftQaCrashError(target);
}
