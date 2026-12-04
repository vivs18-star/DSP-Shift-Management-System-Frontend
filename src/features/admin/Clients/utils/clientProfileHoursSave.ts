import { isAxiosError } from 'axios';

import type { PatientWritePayload } from '@api/types/patient.admin.dto';

/** Hours balances are stored with two decimals; compare at that precision (matches the API). */
export function sameHoursBalance(a: number, b: number): boolean {
  return Math.abs(Number(a) - Number(b)) < 0.005;
}

/** Reads `availableHours` from a GET /patient/:id payload (wrapped or not). */
export function readClientAvailableHours(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const inner =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record;
  const value = inner.availableHours;
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * MED-BUG-10: PUT /patient/:id only applies `availableHours` when the request
 * also carries `expectedAvailableHours` (the balance the form loaded). Adds it
 * when the admin changed the balance; otherwise the payload is left as is and
 * the API ignores the (possibly stale) balance.
 */
export function withExpectedAvailableHours(
  payload: PatientWritePayload,
  loadedAvailableHours: number | null | undefined
): PatientWritePayload {
  const rest: PatientWritePayload = { ...payload };
  delete rest.expectedAvailableHours;
  if (
    loadedAvailableHours === null ||
    loadedAvailableHours === undefined ||
    !Number.isFinite(loadedAvailableHours)
  ) {
    return rest;
  }
  const requested = Number(rest.availableHours);
  if (!Number.isFinite(requested)) return rest;
  if (sameHoursBalance(requested, loadedAvailableHours)) return rest;
  return { ...rest, expectedAvailableHours: loadedAvailableHours };
}

const AVAILABLE_HOURS_CONFLICT_RE = /available hours changed/i;

/** True when PUT /patient/:id answered 409 because the hours balance moved since the form loaded. */
export function isAvailableHoursConflictError(error: unknown): boolean {
  if (!isAxiosError(error) || error.response?.status !== 409) return false;
  const data = error.response?.data as
    | { message?: string | string[] }
    | undefined;
  const messages = Array.isArray(data?.message)
    ? data.message
    : [data?.message ?? ''];
  return messages.some(
    (message) =>
      typeof message === 'string' && AVAILABLE_HOURS_CONFLICT_RE.test(message)
  );
}

/** The balance the API reported in its 409 message ("… (now 12.50) …"), if any. */
export function parseConflictCurrentHours(error: unknown): number | null {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data as
    | { message?: string | string[] }
    | undefined;
  const message = Array.isArray(data?.message)
    ? data.message.join(' ')
    : (data?.message ?? '');
  const match = /\(now (-?\d+(?:\.\d+)?)\)/i.exec(message);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) ? num : null;
}
