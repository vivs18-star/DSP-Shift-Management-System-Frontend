import { SHIFT_STATUS } from '@constant/index';

import type { NewShiftSchemaType } from '@/types';

const isActiveClockStatus = (status?: string | null) =>
  status === SHIFT_STATUS.RUNNING || status === SHIFT_STATUS.PENDING_CLOCKIN;

/** Queue/activation fields present on server visit rows but not yet on NewShiftSchemaType. */
type VisitAuthorityFields = NewShiftSchemaType & {
  activatedAt?: string | null;
  queuePosition?: number | null;
};

/** Server-owned fields for active shifts (clock + schedule + handoff queue). */
function applyServerAuthorityFields(
  target: VisitAuthorityFields,
  server: VisitAuthorityFields
): void {
  if (server.startedAt) target.startedAt = server.startedAt;
  if (server.status) target.status = server.status;
  target.endedAt = server.endedAt ?? '';
  if (server.scheduledStartAt != null) {
    target.scheduledStartAt = server.scheduledStartAt;
  }
  if (server.scheduledEndAt != null) {
    target.scheduledEndAt = server.scheduledEndAt;
  }
  if (server.submittedAt != null) target.submittedAt = server.submittedAt;
  if (server.activatedAt != null) {
    target.activatedAt = server.activatedAt;
  }
  if (server.queuePosition != null) {
    target.queuePosition = server.queuePosition;
  }
  if (server.handoffSourceVisitId !== undefined) {
    target.handoffSourceVisitId = server.handoffSourceVisitId;
  }
  if (server.handoffAcknowledgedAt !== undefined) {
    target.handoffAcknowledgedAt = server.handoffAcknowledgedAt;
  }
}

/** True when server authority fields differ between two visit rows. */
export function serverAuthorityFieldsDiffer(
  a: NewShiftSchemaType | null | undefined,
  b: NewShiftSchemaType | null | undefined
): boolean {
  if (!a || !b) return Boolean(a || b);
  return (
    a.startedAt !== b.startedAt ||
    a.status !== b.status ||
    (a.endedAt || '') !== (b.endedAt || '') ||
    (a.scheduledStartAt || '') !== (b.scheduledStartAt || '') ||
    (a.scheduledEndAt || '') !== (b.scheduledEndAt || '') ||
    (a.submittedAt || '') !== (b.submittedAt || '') ||
    (a.handoffSourceVisitId ?? null) !== (b.handoffSourceVisitId ?? null) ||
    (a.handoffAcknowledgedAt || '') !== (b.handoffAcknowledgedAt || '')
  );
}

/**
 * Merges a server visit into the local IndexedDB row.
 * For RUNNING / PENDING_CLOCKIN shifts, server clock fields win so a stale
 * local cache cannot reset startedAt after the DSP forgot to clock out.
 * Unsynced local edits (synced === 0) are preserved — only authority fields update.
 */
export function mergeServerVisitIntoLocal(
  local: NewShiftSchemaType | null | undefined,
  server: NewShiftSchemaType | null | undefined
): NewShiftSchemaType | null {
  if (!server) return local ?? null;

  if (!local) {
    return { ...server, synced: 1 };
  }

  if (!isActiveClockStatus(server.status)) {
    if (local.synced === 0) return local;
    return { ...local, ...server, synced: 1 };
  }

  const merged: VisitAuthorityFields = { ...local };
  applyServerAuthorityFields(merged, server);
  merged.synced = local.synced === 0 ? 0 : 1;

  return merged;
}

/** True when a running shift is past its scheduled end (forgotten clock-out). */
export function isShiftPastScheduledEnd(shift: NewShiftSchemaType): boolean {
  if (!isActiveClockStatus(shift.status) || shift.endedAt) return false;
  if (!shift.scheduledEndAt) return false;
  const endMs = new Date(shift.scheduledEndAt).getTime();
  return !Number.isNaN(endMs) && Date.now() > endMs;
}
