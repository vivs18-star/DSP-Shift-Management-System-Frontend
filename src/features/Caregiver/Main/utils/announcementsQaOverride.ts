/**
 * QA trigger for the DSP announcements card on `/dsp/main` (#1025, #1039).
 *
 * The QA accounts always have announcements, so the empty, error and slow
 * states of the card cannot be seen on a deployed build. Opening the page with
 * `?qaAnnouncementsState=<state>` forces the card into that state without
 * touching server data. Supported states:
 *
 * - `empty`   — the settled "no announcements" state.
 * - `error`   — the settled error state with Retry.
 * - `slow`    — the "taking longer than usual" state with Retry; after a few
 *               seconds (or on Retry) the real feed is let through, so the
 *               card settles like a slow load that finally answered (#1055).
 * - `loading` — a request that never settles: skeletons, then the slow state
 *               once ANNOUNCEMENTS_QA_LOADING_SKELETON_MS has passed.
 *
 * The shorter `?qaAnnouncements=` is accepted as an alias (#1033) — QA scripts
 * use that spelling. The bare `?announcements=` is accepted too (#1036).
 * When no parameter is present, a `qaAnnouncementsState` key in localStorage
 * is used, so the state survives navigation and language switches (#1039).
 *
 * Precedence: `qaAnnouncementsState`, then `qaAnnouncements`, then
 * `announcements`, then localStorage.
 *
 * `off` (aliases `none`, `clear`, `reset`, `live`) in any of the parameters
 * shows the real feed and removes the stored key, so a state forced by an
 * earlier check cannot leak into the rest of a QA tour (#1045).
 *
 * Inert in production: the override is ignored when the build's environment
 * (`VITE_SENTRY_ENVIRONMENT`, set per stage by the deploy workflow) is
 * `production`.
 */
export const ANNOUNCEMENTS_QA_STATE_PARAM = 'qaAnnouncementsState';
export const ANNOUNCEMENTS_QA_STATE_PARAM_ALIAS = 'qaAnnouncements';
export const ANNOUNCEMENTS_QA_STATE_PARAM_SHORT = 'announcements';
export const ANNOUNCEMENTS_QA_STATE_STORAGE_KEY = 'qaAnnouncementsState';

export const ANNOUNCEMENTS_QA_OVERRIDES = [
  'empty',
  'error',
  'slow',
  'loading'
] as const;

export type AnnouncementsQaOverride =
  (typeof ANNOUNCEMENTS_QA_OVERRIDES)[number];

/** Values that switch the override off and clear the stored one. */
export const ANNOUNCEMENTS_QA_CLEAR_VALUES = [
  'off',
  'none',
  'clear',
  'reset',
  'live'
] as const;

const OFF = 'off' as const;

const parseOverride = (
  value: string | null | undefined
): AnnouncementsQaOverride | typeof OFF | null => {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return null;
  if (
    (ANNOUNCEMENTS_QA_CLEAR_VALUES as readonly string[]).includes(normalized)
  ) {
    return OFF;
  }
  return (ANNOUNCEMENTS_QA_OVERRIDES as readonly string[]).includes(normalized)
    ? (normalized as AnnouncementsQaOverride)
    : null;
};

const fromUrl = (
  search: string | null | undefined
): AnnouncementsQaOverride | typeof OFF | null => {
  const params = new URLSearchParams(search ?? '');
  return (
    parseOverride(params.get(ANNOUNCEMENTS_QA_STATE_PARAM)) ??
    parseOverride(params.get(ANNOUNCEMENTS_QA_STATE_PARAM_ALIAS)) ??
    parseOverride(params.get(ANNOUNCEMENTS_QA_STATE_PARAM_SHORT))
  );
};

/** Whether the URL asks to switch the override off (and clear storage). */
export function isAnnouncementsQaClearRequest(
  search: string | null | undefined
): boolean {
  return fromUrl(search) === OFF;
}

export function getAnnouncementsQaOverride(
  search: string | null | undefined,
  environment: string | null | undefined,
  stored?: string | null
): AnnouncementsQaOverride | null {
  if ((environment ?? '').trim().toLowerCase() === 'production') return null;
  const fromParams = fromUrl(search);
  if (fromParams === OFF) return null;
  if (fromParams) return fromParams;
  const fromStorage = parseOverride(stored);
  return fromStorage === OFF ? null : fromStorage;
}

const readStoredOverride = (): string | null => {
  try {
    return window.localStorage?.getItem(ANNOUNCEMENTS_QA_STATE_STORAGE_KEY);
  } catch {
    return null;
  }
};

const clearStoredOverride = (): void => {
  try {
    window.localStorage?.removeItem(ANNOUNCEMENTS_QA_STATE_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing stored to clear.
  }
};

/** Reads the override from the current browser URL and build environment. */
export function readAnnouncementsQaOverride(): AnnouncementsQaOverride | null {
  if (typeof window === 'undefined') return null;
  // Never let the QA switch break the card (and with it /dsp/main) (#1070).
  try {
    const search = window.location?.search ?? '';
    // `?qaAnnouncements=off` also forgets a state stored by an earlier check.
    if (isAnnouncementsQaClearRequest(search)) clearStoredOverride();
    return getAnnouncementsQaOverride(
      search,
      import.meta.env.VITE_SENTRY_ENVIRONMENT,
      readStoredOverride()
    );
  } catch {
    return null;
  }
}
