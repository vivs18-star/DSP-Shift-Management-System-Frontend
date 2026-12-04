import { isAxiosError } from 'axios';

import { extractCareChangeRejection } from './careChangeRejection';

/** API business-rule failures that must never be queued as offline `synced: 0`. */
const PERMANENT_VISIT_SYNC_PATTERNS: RegExp[] = [
  /overlaps with/i,
  /already an open shift/i,
  /already have (?:an open shift|two open client shifts)/i,
  /Allow 1 to 2 Care/i,
  /Cannot end shift/i,
  /Cannot create shift/i,
  /Cannot start shift/i,
  /Cannot approve shift/i,
  /snapshots are immutable/i,
  /already exists with a different hash/i,
  /DSP id is required/i,
  /blackout/i
];

type BlackoutErrorBody = {
  code?: string;
  blackoutId?: string;
  reason?: string;
  message?:
    | string
    | string[]
    | {
        code?: string;
        message?: string;
        blackoutId?: string;
        reason?: string;
      };
};

export type BlackoutRejectionDetails = {
  code: 'BLACKOUT_ACTIVE';
  blackoutId: string;
  reason: string;
  message: string;
};

/** Structured blackout gate rejection — never queue as an offline RUNNING visit. */
export class BlackoutClockInError extends Error {
  readonly code = 'BLACKOUT_ACTIVE' as const;
  readonly blackoutId: string;
  readonly reason: string;
  readonly clientId: string;

  constructor(details: {
    blackoutId: string;
    reason: string;
    clientId: string;
    message: string;
  }) {
    super(details.message);
    this.name = 'BlackoutClockInError';
    this.blackoutId = details.blackoutId;
    this.reason = details.reason;
    this.clientId = details.clientId;
  }
}

export function extractApiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const body = err.response?.data as BlackoutErrorBody | undefined;
    const message = body?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message[0]) return String(message[0]);
    if (message && typeof message === 'object' && !Array.isArray(message)) {
      if (typeof message.message === 'string') return message.message;
    }
    return err.message || '';
  }
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : '';
}

/**
 * Parse a blackout clock-in rejection (HTTP 400 + `BLACKOUT_ACTIVE`).
 * Auth/RBAC denials stay on 403 and are intentionally ignored here.
 */
export function extractBlackoutRejection(
  err: unknown
): BlackoutRejectionDetails | null {
  if (!isAxiosError(err)) return null;
  if (err.response?.status !== 400) return null;

  const body = err.response?.data as BlackoutErrorBody | undefined;
  if (!body) return null;

  const nested =
    body.message &&
    typeof body.message === 'object' &&
    !Array.isArray(body.message)
      ? body.message
      : null;

  const code = nested?.code ?? body.code;
  const blackoutId = nested?.blackoutId ?? body.blackoutId;
  const reason = nested?.reason ?? body.reason;
  const message =
    (typeof body.message === 'string' && body.message.trim()) ||
    (typeof nested?.message === 'string' && nested.message.trim()) ||
    '';

  if (code !== 'BLACKOUT_ACTIVE' || !blackoutId) return null;

  return {
    code: 'BLACKOUT_ACTIVE',
    blackoutId: String(blackoutId),
    reason: String(reason || 'Blackout'),
    message: message || `You are in a blackout for "${reason || 'Blackout'}".`
  };
}

export function matchesPermanentVisitSyncMessage(message: string): boolean {
  if (!message.trim()) return false;
  return PERMANENT_VISIT_SYNC_PATTERNS.some((pattern) => pattern.test(message));
}

export function isPermanentVisitSyncRejection(err: unknown): boolean {
  if (extractBlackoutRejection(err)) return true;
  if (extractCareChangeRejection(err)) return true;

  const status = isAxiosError(err) ? err.response?.status : undefined;
  // Network / offline failures have no HTTP status — those may still queue offline.
  // Blackout is HTTP 400 only; 403 is auth/RBAC and is never treated as blackout.
  if (status != null && status !== 400 && status !== 409 && status !== 422) {
    return false;
  }
  if (isAxiosError(err) && status == null) {
    return false;
  }
  return matchesPermanentVisitSyncMessage(extractApiErrorMessage(err));
}

export function isImmutableSnapshotConflict(err: unknown): boolean {
  const message = extractApiErrorMessage(err);
  return (
    /snapshots are immutable/i.test(message) ||
    /already exists with a different hash/i.test(message)
  );
}
