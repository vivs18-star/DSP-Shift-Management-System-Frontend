/**
 * QA trigger for the DSP shift status (header pill + Main Clock In) (#1122).
 *
 * On a deployed build the shift status check always answers, so the pill
 * always settles on Clock In and its failure state could not be seen. Opening
 * a DSP page with `?qaShiftStatus=<state>` forces it without touching server
 * data:
 *
 * - `error`   — the shift status check is treated as failed: Clock In stays
 *               available (from the device's own data) and `/dsp/main` shows
 *               "We could not check your shift status." with Retry.
 * - `loading` — the check is treated as never answering: "Loading shift" for
 *               at most the normal spinner budget (5 s), then the same
 *               error + Retry state with Clock In available.
 *
 * The value is also kept in localStorage under `qaShiftStatus`, so it survives
 * navigation and reloads. `off` (aliases `none`, `clear`, `reset`, `live`)
 * shows the real status and removes the stored key.
 *
 * Inert in production: ignored when `VITE_SENTRY_ENVIRONMENT` is `production`.
 */
export const SHIFT_STATUS_QA_PARAM = 'qaShiftStatus';
export const SHIFT_STATUS_QA_STORAGE_KEY = 'qaShiftStatus';

export const SHIFT_STATUS_QA_OVERRIDES = ['error', 'loading'] as const;

export type ShiftStatusQaOverride = (typeof SHIFT_STATUS_QA_OVERRIDES)[number];

const CLEAR_VALUES = ['off', 'none', 'clear', 'reset', 'live'];

const OFF = 'off' as const;

const parseOverride = (
  value: string | null | undefined
): ShiftStatusQaOverride | typeof OFF | null => {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return null;
  if (CLEAR_VALUES.includes(normalized)) return OFF;
  return (SHIFT_STATUS_QA_OVERRIDES as readonly string[]).includes(normalized)
    ? (normalized as ShiftStatusQaOverride)
    : null;
};

export function getShiftStatusQaOverride(
  search: string | null | undefined,
  environment: string | null | undefined,
  stored?: string | null
): ShiftStatusQaOverride | null {
  if ((environment ?? '').trim().toLowerCase() === 'production') return null;
  const fromParams = parseOverride(
    new URLSearchParams(search ?? '').get(SHIFT_STATUS_QA_PARAM)
  );
  if (fromParams === OFF) return null;
  if (fromParams) return fromParams;
  const fromStorage = parseOverride(stored);
  return fromStorage === OFF ? null : fromStorage;
}

/** Reads the override from the current URL / localStorage and remembers it. */
export function readShiftStatusQaOverride(): ShiftStatusQaOverride | null {
  if (typeof window === 'undefined') return null;
  // Never let the QA switch break the page.
  try {
    const environment = import.meta.env.VITE_SENTRY_ENVIRONMENT;
    if ((environment ?? '').trim().toLowerCase() === 'production') return null;
    const search = window.location?.search ?? '';
    const fromParams = parseOverride(
      new URLSearchParams(search).get(SHIFT_STATUS_QA_PARAM)
    );
    const storage = window.localStorage;
    if (fromParams === OFF) {
      storage?.removeItem(SHIFT_STATUS_QA_STORAGE_KEY);
      return null;
    }
    if (fromParams) {
      storage?.setItem(SHIFT_STATUS_QA_STORAGE_KEY, fromParams);
      return fromParams;
    }
    return getShiftStatusQaOverride(
      '',
      environment,
      storage?.getItem(SHIFT_STATUS_QA_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}
