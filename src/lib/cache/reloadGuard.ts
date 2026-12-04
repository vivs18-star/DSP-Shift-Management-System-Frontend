/**
 * Loop guard for the automatic "reload onto the current build" recoveries.
 *
 * These guards used to be a plain `'1'` flag kept for the whole tab session:
 * after the first recovery, every later stale-chunk failure in the same tab
 * (the next deploy, a long QA run, a tab left open for days) skipped the reload
 * and left the user on the "Something went wrong" screen instead, which is how
 * `/dsp/my-tickets/:id` could still fail after a deploy (#1071).
 *
 * The guard now stores when the last attempt happened and only blocks a new
 * attempt inside a short window. That still stops reload loops (a chunk that
 * is broken on the server fails again within seconds of the reload) but lets
 * the tab recover again from later deploys.
 */
export const RELOAD_GUARD_WINDOW_MS = 60_000;

type GuardStorage = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStorage = (): GuardStorage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

/**
 * True when no reload was attempted for `key` within the window. Legacy `'1'`
 * values (and anything unreadable) count as an old attempt, so they no longer
 * block recovery for the rest of the session.
 */
export function canAttemptReload(
  key: string,
  {
    now = Date.now(),
    windowMs = RELOAD_GUARD_WINDOW_MS,
    storage = defaultStorage()
  }: { now?: number; windowMs?: number; storage?: GuardStorage | null } = {}
): boolean {
  if (!storage) return true;
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return true;
  }
  if (!raw) return true;

  const last = Number(raw);
  if (!Number.isFinite(last)) return true;
  // A timestamp from the future (clock change) must not block forever.
  if (last > now) return true;
  return now - last >= windowMs;
}

/** Records a reload attempt for `key` at `now`. */
export function markReloadAttempt(
  key: string,
  {
    now = Date.now(),
    storage = defaultStorage()
  }: { now?: number; storage?: GuardStorage | null } = {}
): void {
  if (!storage) return;
  try {
    storage.setItem(key, String(now));
  } catch {
    // Storage full or blocked: the reload still happens, just unguarded once.
  }
}
