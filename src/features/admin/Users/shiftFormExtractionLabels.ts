import type { ExtractedShiftFormFieldDTO } from '@api/types/shiftForm.dto';
import moment from 'moment-timezone';

function formatStoredDateForDisplay(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value) return '—';
  const iso = moment(value, 'YYYY-MM-DD', true);
  if (iso.isValid()) return iso.format('MM/DD/YYYY');
  const us = moment(value, 'MM/DD/YYYY', true);
  if (us.isValid()) return us.format('MM/DD/YYYY');
  return value;
}

const STANDARD_FIELD_LABELS: Record<string, string> = {
  date: 'Date',
  start_time: 'Start time',
  end_time: 'End time',
  total_hours: 'Total hours',
  lunch: 'Lunch',
  break: 'Break',
  location: 'Location',
  notes: 'Shift notes',
  attestation: 'Acknowledgment',
  attestation_name: 'Printed name',
  signature_present: 'Signature',
  date_signed: 'Date signed'
};

export function getShiftFormFieldLabel(key: string): string {
  return STANDARD_FIELD_LABELS[key] ?? key;
}

export function formatShiftFormFieldValue(
  field: ExtractedShiftFormFieldDTO
): string {
  if (field.values && typeof field.values.completed === 'boolean') {
    const status = field.values.completed ? 'Completed' : 'Not completed';
    const comment =
      typeof field.values.comment === 'string' && field.values.comment.trim()
        ? ` — ${field.values.comment.trim()}`
        : '';
    return `${status}${comment}`;
  }

  if (field.value == null || field.value === '') {
    return '—';
  }

  if (typeof field.value === 'boolean') {
    return field.value ? 'Yes' : 'No';
  }

  if (field.key === 'date' || field.key === 'date_signed') {
    return formatStoredDateForDisplay(field.value);
  }

  return String(field.value);
}

export function isChecklistExtractionField(key: string): boolean {
  return !(key in STANDARD_FIELD_LABELS);
}
