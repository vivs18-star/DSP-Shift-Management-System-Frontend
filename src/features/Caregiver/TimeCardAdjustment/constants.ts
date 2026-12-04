export const TIME_CARD_ADJUSTMENT_FIELDS = [
  { label: 'GPS', value: 'GPS' },
  { label: 'Notes', value: 'NOTES' },
  { label: 'Care Checklist', value: 'CARE_CHECKLIST' },
  { label: 'Start Time', value: 'START_TIME' },
  { label: 'End Time', value: 'END_TIME' }
] as const;

export const START_TIME_CHANGE_REASONS = [
  'Forgot to clock in at the beginning of shift',
  'Clocked in too early',
  'No internet service to clock in',
  'Created manually due to data entry error',
  'SPA not in place at time of service',
  'Exception granted',
  'eXPRS was unavailable'
] as const;

export const END_TIME_CHANGE_REASONS = [
  'Forgot to clock out at the end of shift',
  'No internet service to clock out',
  'Mistakenly clocked out',
  'Created manually due to data entry error',
  'SPA not in place at time of service',
  'Exception granted',
  'eXPRS was unavailable'
] as const;

export const TIME_CARD_FIELD_LABELS: Record<string, string> = {
  GPS: 'GPS',
  NOTES: 'Notes',
  CARE_CHECKLIST: 'Care Checklist',
  START_TIME: 'Start Time',
  END_TIME: 'End Time'
};
