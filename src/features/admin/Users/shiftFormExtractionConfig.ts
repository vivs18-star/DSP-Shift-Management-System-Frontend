/** Mirrors required flags in shift-form-definition.builder.ts */
export const REQUIRED_SHIFT_FORM_SCALAR_KEYS = new Set([
  'date',
  'start_time',
  'end_time',
  'location',
  'notes',
  'attestation',
  'attestation_name'
]);

export const INTERVAL_FIELD_KEYS = new Set(['lunch', 'break']);

/** Display order for standard shift form fields in review. */
export const STANDARD_SCALAR_FIELD_ORDER = [
  'date',
  'start_time',
  'end_time',
  'total_hours',
  'lunch',
  'break',
  'location',
  'notes',
  'attestation',
  'attestation_name',
  'signature_present',
  'date_signed'
] as const;

export type ShiftFormIntervalEntry = {
  id: string;
  startTime: string;
  endTime: string;
};

export type ShiftFormFieldEditKind =
  | 'text'
  | 'textarea'
  | 'date'
  | 'time'
  | 'boolean'
  | 'interval'
  | 'checklist';

export function getShiftFormFieldEditKind(
  key: string,
  isChecklist: boolean
): ShiftFormFieldEditKind {
  if (INTERVAL_FIELD_KEYS.has(key)) return 'interval';
  if (isChecklist) return 'checklist';
  if (key === 'date' || key === 'date_signed') return 'date';
  if (key === 'start_time' || key === 'end_time') return 'time';
  if (key === 'attestation' || key === 'signature_present') return 'boolean';
  if (key === 'notes') return 'textarea';
  return 'text';
}
