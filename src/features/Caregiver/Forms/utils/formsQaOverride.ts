/**
 * QA trigger for the DSP Forms list on `/dsp/forms` (#1056).
 *
 * The QA accounts always have assigned forms and the forms request cannot be
 * made to fail from the browser on a deployed build, so the error, empty and
 * loading states of the list could not be checked. Opening the page with
 * `?qaFormsState=<state>` (alias `?qaForms=`) forces the list into that state
 * without touching server data. Supported states:
 *
 * - `empty`   — the settled "no forms assigned" state (counts at 0).
 * - `error`   — the settled error state with Retry. Retry drops the override
 *               and loads the real list, so the retry path can be seen working.
 * - `loading` — a request that does not answer: skeletons, then the error
 *               state with Retry once the lookup timeout has passed.
 *
 * When no parameter is present, a `qaFormsState` key in localStorage is used,
 * so the state survives navigation. `off` (aliases `none`, `clear`, `reset`,
 * `live`) shows the real list and removes the stored key.
 *
 * Inert in production: ignored when the build's environment
 * (`VITE_SENTRY_ENVIRONMENT`) is `production`.
 */
export const FORMS_QA_STATE_PARAM = 'qaFormsState';
export const FORMS_QA_STATE_PARAM_ALIAS = 'qaForms';
export const FORMS_QA_STATE_STORAGE_KEY = 'qaFormsState';

export const FORMS_QA_OVERRIDES = ['empty', 'error', 'loading'] as const;

export type FormsQaOverride = (typeof FORMS_QA_OVERRIDES)[number];

export const FORMS_QA_CLEAR_VALUES = [
  'off',
  'none',
  'clear',
  'reset',
  'live'
] as const;

const OFF = 'off' as const;

/**
 * How long a forced `loading` shows skeletons before it settles on the error
 * state, like a request that ran into its timeout. Shorter than the real
 * lookup timeout so a QA tour sees both phases.
 */
export const FORMS_QA_LOADING_MS = 8_000;

const parseOverride = (
  value: string | null | undefined
): FormsQaOverride | typeof OFF | null => {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return null;
  if ((FORMS_QA_CLEAR_VALUES as readonly string[]).includes(normalized)) {
    return OFF;
  }
  return (FORMS_QA_OVERRIDES as readonly string[]).includes(normalized)
    ? (normalized as FormsQaOverride)
    : null;
};

const fromUrl = (
  search: string | null | undefined
): FormsQaOverride | typeof OFF | null => {
  const params = new URLSearchParams(search ?? '');
  return (
    parseOverride(params.get(FORMS_QA_STATE_PARAM)) ??
    parseOverride(params.get(FORMS_QA_STATE_PARAM_ALIAS))
  );
};

export function isFormsQaClearRequest(
  search: string | null | undefined
): boolean {
  return fromUrl(search) === OFF;
}

export function getFormsQaOverride(
  search: string | null | undefined,
  environment: string | null | undefined,
  stored?: string | null
): FormsQaOverride | null {
  if ((environment ?? '').trim().toLowerCase() === 'production') return null;
  const fromParams = fromUrl(search);
  if (fromParams === OFF) return null;
  if (fromParams) return fromParams;
  const fromStorage = parseOverride(stored);
  return fromStorage === OFF ? null : fromStorage;
}

const readStoredOverride = (): string | null => {
  try {
    return window.localStorage?.getItem(FORMS_QA_STATE_STORAGE_KEY);
  } catch {
    return null;
  }
};

const clearStoredOverride = (): void => {
  try {
    window.localStorage?.removeItem(FORMS_QA_STATE_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing stored to clear.
  }
};

/** Forgets a stored override (Retry from a forced state loads the real list). */
export function clearStoredFormsQaOverride(): void {
  if (typeof window === 'undefined') return;
  clearStoredOverride();
}

/** Reads the override from the current browser URL and build environment. */
export function readFormsQaOverride(): FormsQaOverride | null {
  if (typeof window === 'undefined') return null;
  const search = window.location.search;
  if (isFormsQaClearRequest(search)) clearStoredOverride();
  return getFormsQaOverride(
    search,
    import.meta.env.VITE_SENTRY_ENVIRONMENT,
    readStoredOverride()
  );
}
