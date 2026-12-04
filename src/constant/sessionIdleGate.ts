export const IDLE_TIMEOUT_MS = 24 * 60 * 60 * 1000;

export const SESSION_LAST_ACTIVE_KEY = 'rg_last_active_at';

export function touchSessionActivity(): void {
  try {
    localStorage.setItem(SESSION_LAST_ACTIVE_KEY, String(Date.now()));
  } catch {
    /* ignore — storage may be full or blocked */
  }
}

export function isSessionIdle(): boolean {
  try {
    const raw = localStorage.getItem(SESSION_LAST_ACTIVE_KEY);
    if (!raw) return true;
    return Date.now() - Number(raw) > IDLE_TIMEOUT_MS;
  } catch {
    return true;
  }
}

export function clearSessionActivity(): void {
  try {
    localStorage.removeItem(SESSION_LAST_ACTIVE_KEY);
  } catch {
    /* ignore */
  }
}
