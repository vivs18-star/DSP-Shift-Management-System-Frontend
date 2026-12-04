import { formatDateTime12Hour } from '@/helper/dateUtils';

import type { ClientRelationsCallRow } from '@api/types/patient.admin.dto';

export function formatContactNotesDate(
  value: string | null | undefined
): string {
  if (!value) return '—';
  return formatDateTime12Hour(value) || value;
}

export function formatRecordedByName(row: ClientRelationsCallRow): string {
  return row.recordedByName?.trim() || row.recordedByEmail?.trim() || '—';
}

export function normalizeContactNotesRow(
  row: ClientRelationsCallRow
): ClientRelationsCallRow {
  return {
    ...row,
    notes: row.notes?.trim() || null,
    concerns: row.concerns?.trim() || null,
    recordedByName: row.recordedByName?.trim() || null,
    recordedByEmail: row.recordedByEmail?.trim() || null
  };
}
