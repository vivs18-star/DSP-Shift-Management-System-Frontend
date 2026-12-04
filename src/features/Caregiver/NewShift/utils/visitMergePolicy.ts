import { SHIFT_STATUS } from '@constant/index';

import type { NewShiftSchemaType } from '@/types';

/**
 * Tier 1 (server authority) — shift lifecycle fields.
 * Always overwritten by server data when the app is online and authenticated.
 */
export const TIER1_SERVER_AUTHORITY_FIELDS: (keyof NewShiftSchemaType)[] = [
  'status',
  'startedAt',
  'endedAt',
  'submittedAt',
  'careSessionId',
  'queuePosition',
  'handoffSourceVisitId',
  'handoffAcknowledgedAt',
  'activatedAt',
  'clockOutReminderSentAt',
  'isAdminOnly'
];

/**
 * Tier 2 (last-write-wins) — documentation fields.
 * Local wins only when local updatedAt > server updatedAt.
 */
export const TIER2_LWW_FIELDS: (keyof NewShiftSchemaType)[] = [
  'notes',
  'draft',
  'signature',
  'image',
  'shiftLogs',
  'adminTimeReason'
];

const TERMINAL_STATUSES = new Set<string>([
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.REJECTED,
  SHIFT_STATUS.IN_REVIEW
]);

export type MergeOutcome = {
  merged: NewShiftSchemaType;
  conflictFields: string[];
};

/**
 * Merges a server visit into a local visit using tiered field policy.
 *
 * - Tier 1: Server always wins (lifecycle).
 * - Tier 2: LWW by updatedAt (documentation).
 * - Tier 3: If both sides modified Tier 2 fields and timestamps tie, flag as conflict.
 */
export function mergeServerVisitIntoLocal(
  local: NewShiftSchemaType,
  server: NewShiftSchemaType
): MergeOutcome {
  const merged = { ...local };
  const conflictFields: string[] = [];

  // Tier 1: always server-wins
  for (const field of TIER1_SERVER_AUTHORITY_FIELDS) {
    if (field in server) {
      (merged as Record<string, unknown>)[field] = (
        server as Record<string, unknown>
      )[field];
    }
  }

  // Tier 2: LWW merge
  const localTs = new Date(local.updatedAt || 0).getTime();
  const serverTs = new Date(server.updatedAt || 0).getTime();

  for (const field of TIER2_LWW_FIELDS) {
    const localVal = (local as Record<string, unknown>)[field];
    const serverVal = (server as Record<string, unknown>)[field];

    if (localVal === serverVal) continue;

    if (serverTs > localTs) {
      (merged as Record<string, unknown>)[field] = serverVal;
    } else if (serverTs === localTs && localVal !== serverVal) {
      // Tier 3: true conflict — flag it
      conflictFields.push(field);
      // Default: keep local for Tier 3 conflicts until user resolves
    }
    // else localTs > serverTs — local wins, keep as-is
  }

  // Metadata always from server
  merged.clientName = server.clientName ?? local.clientName;
  merged.clientId = server.clientId ?? local.clientId;
  merged.scheduledStartAt = server.scheduledStartAt ?? local.scheduledStartAt;
  merged.scheduledEndAt = server.scheduledEndAt ?? local.scheduledEndAt;
  merged.dateOfService = server.dateOfService ?? local.dateOfService;
  merged.updatedAt = server.updatedAt ?? local.updatedAt;

  // Terminal server status → mark synced to stop shielding
  if (merged.status && TERMINAL_STATUSES.has(merged.status)) {
    merged.synced = 1;
  }

  return { merged, conflictFields };
}
