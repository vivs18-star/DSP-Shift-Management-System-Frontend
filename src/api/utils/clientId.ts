import type { IClient } from '@api/types/patient.dto';

const CLIENT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Client (patient) ids are server UUIDs. Anything else in a client URL
 * (`/dsp/my-clients/1`, a typo, a stale bookmark) can never match a client, so
 * the page shows "not found" at once instead of waiting on a request the API
 * cannot answer with a client (#1003).
 */
export const isClientId = (value: unknown): value is string =>
  typeof value === 'string' && CLIENT_ID_RE.test(value.trim());

/**
 * The client record inside `useGetClientById`'s data. Online the query holds
 * the API envelope (`{ success, message, data: client }`), offline it holds
 * `{ data: client }`, and older caches may hold the client itself. Returns null
 * when there is no client (no record or no id) (#1003).
 */
export function unwrapClient(payload: unknown): IClient | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as { id?: unknown; data?: unknown };
  const inner = record.data;
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id) return inner as IClient;
  }
  if (typeof record.id === 'string' && record.id) {
    return payload as IClient;
  }
  return null;
}
