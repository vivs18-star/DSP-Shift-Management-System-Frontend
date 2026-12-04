/**
 * Tracks whether logout is being held back because the device still has shifts
 * that have never reached the server.
 *
 * Deliberately a module-level store rather than a Redux slice: `handleLogout`
 * is called from non-component code (interceptors, route guards) that has no
 * dispatch available.
 */

export type LogoutGuardState = {
  open: boolean;
  /** Rows that have never been accepted and will be retried. */
  pendingCount: number;
  /** Rows the server refused. Logout deletes these too, so they are counted apart. */
  rejectedCount: number;
};

type Listener = (state: LogoutGuardState) => void;

let state: LogoutGuardState = {
  open: false,
  pendingCount: 0,
  rejectedCount: 0
};
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(state);
}

export const logoutGuard = {
  getState: (): LogoutGuardState => state,

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  open(pendingCount: number, rejectedCount = 0) {
    state = { open: true, pendingCount, rejectedCount };
    emit();
  },

  setCounts(pendingCount: number, rejectedCount: number) {
    if (!state.open) return;
    state = { ...state, pendingCount, rejectedCount };
    emit();
  },

  close() {
    state = { open: false, pendingCount: 0, rejectedCount: 0 };
    emit();
  }
};
