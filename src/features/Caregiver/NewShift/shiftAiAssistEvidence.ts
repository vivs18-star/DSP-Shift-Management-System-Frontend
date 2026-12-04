import { SHIFT_STATUS } from '@constant/index';

import type { LocalShiftEvidence } from '@/db/shiftEvidence';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema';

type ShiftAiAssistFormValues = Pick<
  NewShiftFormSchemaType,
  'notes' | 'clientId' | 'startedAt' | 'serviceType'
>;

/** Clock-in / Current Shift no longer collects service type — notes only. */
export const AI_ASSIST_SHIFT_VALIDATION_FIELDS: (keyof NewShiftFormSchemaType)[] =
  ['notes'];

export function hasNotepadEvidence(entries: LocalShiftEvidence[]): boolean {
  return entries.some((entry) => (entry.content ?? '').trim().length > 0);
}

export function buildShiftPersistFormDataForAiAssist(
  values: ShiftAiAssistFormValues,
  shiftStatus: string
): FormData {
  const formData = new FormData();

  if (values.notes?.trim()) {
    formData.append('notes', values.notes.trim());
  }
  if (values.clientId) {
    formData.append('clientId', values.clientId);
  }
  if (values.startedAt) {
    formData.append('startedAt', values.startedAt);
  }
  if (values.serviceType?.value) {
    formData.set('serviceType', values.serviceType.value);
  }

  formData.append('status', shiftStatus);
  formData.append('draft', 'true');

  return formData;
}

export function resolveShiftStatusForAiAssistPersist(
  shiftState: string,
  endedState: string
): string {
  return shiftState === endedState
    ? SHIFT_STATUS.COMPLETED
    : SHIFT_STATUS.RUNNING;
}
