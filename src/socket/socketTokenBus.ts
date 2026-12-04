/**
 * Tiny pub/sub bus used to notify the SocketProvider whenever the HTTP layer
 * rotates the access token (401 → refresh-token flow in BaseApiClient).
 *
 * Usage:
 *   emit  → socketTokenBus.emit(newAccessToken)
 *   listen → const off = socketTokenBus.on(token => { ... }); // returns unsubscribe fn
 */
type Listener = (token: string) => void;

const listeners = new Set<Listener>();

export const socketTokenBus = {
  emit(token: string): void {
    for (const fn of listeners) {
      fn(token);
    }
  },
  on(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
