/**
 * Tab-session memory of the "first sync settled" gate.
 *
 * `OfflineSyncProvider` lives inside the authenticated layout. Whenever that
 * layout mounts again (leaving it for the public 404 page at an unknown URL
 * and coming back via "Go To Dashboard", a route-guard redirect, or a reload
 * of the tab) the provider used to start over: `initialSyncSettled` went back
 * to false and the 15s failsafe restarted from zero, so the DSP header pill
 * and the Main CTA showed "Loading shift" again although this tab had already
 * finished its first sync and IndexedDB holds that snapshot (#988).
 *
 * The first sync is a once-per-session event, so its outcome and its
 * failsafe deadline are kept here (sessionStorage, with an in-memory
 * fallback), keyed by user so a different account signing in within the same
 * tab waits for its own first sync again.
 */
type GateState = {
  userId: string;
  startedAt: number;
  settled: boolean;
};

const STORAGE_KEY = 'rg-initial-sync-gate';

let memoryGate: GateState | null = null;

const isGateState = (value: unknown): value is GateState => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GateState>;
  return (
    typeof candidate.userId === 'string' &&
    typeof candidate.startedAt === 'number' &&
    typeof candidate.settled === 'boolean'
  );
};

const readGate = (): GateState | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isGateState(parsed)) return parsed;
    }
  } catch {
    // Storage unavailable (private mode, SSR): fall back to memory.
  }
  return memoryGate;
};

const writeGate = (state: GateState): void => {
  memoryGate = state;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Memory copy above still bounds remounts within this page load.
  }
};

const ensureGate = (userId: string, now: number): GateState => {
  const current = readGate();
  if (current && current.userId === userId) return current;
  const fresh = { userId, startedAt: now, settled: false };
  // No user yet (store still hydrating): never overwrite a real user's gate.
  if (userId) writeGate(fresh);
  return fresh;
};

/** Whether this user's first sync of the tab session has already settled. */
export const isInitialSyncSettledForSession = (
  userId: string,
  now: number = Date.now()
): boolean => ensureGate(userId, now).settled;

/** Records that this user's first sync settled (success, failure or failsafe). */
export const markInitialSyncSettledForSession = (
  userId: string,
  now: number = Date.now()
): void => {
  const state = ensureGate(userId, now);
  if (state.settled || !userId) return;
  writeGate({ ...state, settled: true });
};

/**
 * Time left before the failsafe must unblock the UI, measured from when the
 * gate first started for this user, not from the latest provider mount.
 */
export const getInitialSyncFailsafeRemainingMs = (
  userId: string,
  failsafeMs: number,
  now: number = Date.now()
): number => {
  const state = ensureGate(userId, now);
  if (state.settled) return 0;
  return Math.max(0, failsafeMs - Math.max(0, now - state.startedAt));
};

/** Test helper: forget the session gate. */
export const resetInitialSyncGateForTests = (): void => {
  memoryGate = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};
