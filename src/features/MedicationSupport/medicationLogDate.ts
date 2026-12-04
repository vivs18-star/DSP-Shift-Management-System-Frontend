import { formatDateShort2DigitYear } from '@helper/dateUtils';

import type {
  MedicationLogDayDTO,
  MedicationLogEntryDTO
} from '@api/types/medicationSupport.dto';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` → browser-local Date for the date picker (no timezone shift). */
export function isoToPickerDate(iso: string | null | undefined): Date | null {
  const match = ISO_DATE_PATTERN.exec((iso ?? '').trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date picker value → `YYYY-MM-DD` using its local calendar parts. */
export function pickerValueToIso(
  value: Date | string | null | undefined
): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const key = value.trim().slice(0, 10);
    return ISO_DATE_PATTERN.test(key) ? key : null;
  }
  if (Number.isNaN(value.getTime())) return null;
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, '0'),
    String(value.getDate()).padStart(2, '0')
  ].join('-');
}

/** Log date as `MM/DD/YY`, preferring the server-formatted value. */
export function formatMedicationLogDate(
  dayLog: Pick<MedicationLogDayDTO, 'logDate' | 'logDateDisplay'> | undefined
): string {
  if (!dayLog) return '';
  if (dayLog.logDateDisplay?.trim()) return dayLog.logDateDisplay.trim();
  return dayLog.logDate ? formatDateShort2DigitYear(dayLog.logDate) : '';
}

/**
 * Sign-off ("signed without giving medication") entries that still count,
 * in the order they were recorded.
 */
export function activeSignOffEntries(
  entries: MedicationLogEntryDTO[] | undefined
): MedicationLogEntryDTO[] {
  return (entries ?? []).filter((entry) => entry.isSignOff && !entry.voidedAt);
}

/** Time recorded on a sign-off entry, falling back to an em dash. */
export function signOffTimeLabel(entry: MedicationLogEntryDTO): string {
  return entry.timeGiven?.trim() ? entry.timeGiven.trim() : '—';
}
