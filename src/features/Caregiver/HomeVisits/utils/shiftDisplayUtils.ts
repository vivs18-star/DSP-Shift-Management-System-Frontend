import { SHIFT_STATUS } from '@constant/index';

import type { NewShiftSchemaType } from '@/types';

type ShiftStatusInput = Pick<
  NewShiftSchemaType,
  'status' | 'draft' | 'startedAt' | 'endedAt'
>;

export function getShiftDisplayStatus(data: ShiftStatusInput): string {
  if (data.status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return SHIFT_STATUS.PENDING_CLOCKIN;
  }
  if (
    data.status === SHIFT_STATUS.RUNNING ||
    (Boolean(data.startedAt) &&
      !data.endedAt &&
      data.status !== SHIFT_STATUS.COMPLETED &&
      data.status !== SHIFT_STATUS.CANCELLED &&
      data.status !== SHIFT_STATUS.IN_REVIEW &&
      data.status !== SHIFT_STATUS.APPROVED &&
      data.status !== SHIFT_STATUS.REJECTED)
  ) {
    return SHIFT_STATUS.RUNNING;
  }
  if (data.status === SHIFT_STATUS.DRAFT || data.draft) {
    return SHIFT_STATUS.DRAFT;
  }
  return data.status || SHIFT_STATUS.COMPLETED;
}

import type { TFunction } from 'i18next';

export const shiftStatusLabelFor = (
  status: string,
  t: TFunction<'dsp'>
): string => {
  if (status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return t('shifts.listRow.pendingClockin');
  }
  if (status === SHIFT_STATUS.RUNNING) {
    return t('shifts.listRow.running');
  }
  if (status === SHIFT_STATUS.DRAFT) {
    return t('shifts.listRow.draft');
  }
  if (status === SHIFT_STATUS.COMPLETED) {
    return t('shifts.listRow.completed');
  }
  if (status === SHIFT_STATUS.APPROVED) {
    return t('shifts.listRow.approved');
  }
  return status;
};
