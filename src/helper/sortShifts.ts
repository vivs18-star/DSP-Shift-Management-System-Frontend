import { SHIFT_STATUS } from '@constant/index';

import { NewShiftSchemaType } from '@/types';

type ShiftForSort = NewShiftSchemaType & { status?: string };

const getShiftSortPriority = (shift: ShiftForSort): number => {
  if (shift.status === SHIFT_STATUS.SCHEDULED) return -2;
  if (shift.status === SHIFT_STATUS.PENDING_CLOCKIN) return -1;
  if (shift.status === SHIFT_STATUS.RUNNING) return 0;
  if (shift.draft || shift.status === SHIFT_STATUS.DRAFT) return 1;
  if (shift.status === SHIFT_STATUS.CANCELLED) return 3;
  return 2;
};

const getShiftSortTimestamp = (shift: ShiftForSort): number => {
  const date =
    shift.startedAt || shift.submittedAt || shift.endedAt || shift.createdAt;
  return date ? new Date(date).getTime() : 0;
};

/** SCHEDULED → PENDING_CLOCKIN → RUNNING → DRAFT → completed/other → CANCELLED; newest date within each group. */
export const compareShiftsForDisplay = (
  a: ShiftForSort,
  b: ShiftForSort
): number => {
  const priorityDiff = getShiftSortPriority(a) - getShiftSortPriority(b);
  if (priorityDiff !== 0) return priorityDiff;
  return getShiftSortTimestamp(b) - getShiftSortTimestamp(a);
};

export const sortShiftsForDisplay = <T extends ShiftForSort>(
  shifts: T[]
): T[] => [...shifts].sort(compareShiftsForDisplay);
