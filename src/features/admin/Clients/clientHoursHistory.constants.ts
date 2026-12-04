import { formatDateTime12Hour } from '@/helper/dateUtils';

export const ADJUSTMENT_TYPE_LABELS: Record<string, string> = {
  ADD: 'Added',
  REMOVE: 'Removed',
  RESET: 'Reset',
  MANUAL_SET: 'Manual set',
  ALLOCATED_TOTAL_SET: 'Client total allocation set',
  CLOCK_IN_DEDUCT: 'Shift deduction',
  MONTHLY_RESET: 'Monthly reset'
};

export function formatHours(value: number | string | null | undefined): string {
  if (value == null) return '—';
  const n = Number(value);
  return Number.isNaN(n) ? '—' : n.toFixed(2);
}

export function formatHoursDate(value: string | null | undefined): string {
  if (!value) return '—';
  return formatDateTime12Hour(value) || value;
}

type HistoryActorRow = {
  adjustmentType?: string;
  createdByName?: string | null;
  createdByEmail?: string | null;
  dspName?: string | null;
  dspEmail?: string | null;
  created_by_name?: string | null;
  created_by_email?: string | null;
  dsp_name?: string | null;
  dsp_email?: string | null;
  adjustment_type?: string;
};

function pickString(
  ...values: Array<string | null | undefined>
): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

export function normalizeHistoryRow<T extends HistoryActorRow>(
  row: T
): T & {
  adjustmentType: string;
  createdByName: string | null;
  createdByEmail: string | null;
  dspName: string | null;
  dspEmail: string | null;
} {
  return {
    ...row,
    adjustmentType: row.adjustmentType ?? row.adjustment_type ?? '',
    createdByName: pickString(row.createdByName, row.created_by_name),
    createdByEmail: pickString(row.createdByEmail, row.created_by_email),
    dspName: pickString(row.dspName, row.dsp_name),
    dspEmail: pickString(row.dspEmail, row.dsp_email)
  };
}

export function formatActorName(row: HistoryActorRow): string {
  const normalized = normalizeHistoryRow(row);
  const type = normalized.adjustmentType?.toUpperCase() ?? '';
  const isShiftDeduction = type === 'CLOCK_IN_DEDUCT';

  if (normalized.dspName) return normalized.dspName;
  if (normalized.createdByName) return normalized.createdByName;
  if (normalized.dspEmail) return normalized.dspEmail;
  if (normalized.createdByEmail) return normalized.createdByEmail;
  if (type === 'MONTHLY_RESET') return 'System (monthly reset)';
  if (isShiftDeduction) return 'Shift completion';
  return '—';
}

export function formatActorSubline(row: HistoryActorRow): string | null {
  const normalized = normalizeHistoryRow(row);
  const type = normalized.adjustmentType?.toUpperCase() ?? '';
  const isShiftDeduction = type === 'CLOCK_IN_DEDUCT';
  const displayName = formatActorName(row);

  if (
    isShiftDeduction &&
    normalized.dspEmail &&
    displayName !== normalized.dspEmail
  ) {
    return normalized.dspEmail;
  }
  if (normalized.createdByEmail && displayName !== normalized.createdByEmail) {
    return normalized.createdByEmail;
  }
  return null;
}
