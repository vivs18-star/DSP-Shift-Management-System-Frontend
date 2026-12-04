import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { isCompletedShiftLocked } from '@helper/completedShiftLock';

import type { TFunction } from 'i18next';

export type DspShiftModalIntent =
  | 'create'
  | 'edit'
  | 'ongoing'
  | 'view'
  | 'queued';

export type ShiftModalTarget = {
  id?: string | number;
  tempId?: string | number;
  status?: string;
  draft?: boolean;
  submittedAt?: string;
  endedAt?: string;
  adminCard?: boolean;
};

export type CompletedShiftsLockSettings = {
  completedShiftsLockValue?: number | null;
  completedShiftsLockUnit?: string | null;
};

export const getShiftModalTargetId = (
  shift: ShiftModalTarget
): string | null => {
  const id = shift.id ?? shift.tempId;
  return id != null && String(id) ? String(id) : null;
};

export const resolveShiftModalIntent = (
  shift: ShiftModalTarget,
  lockSettings?: CompletedShiftsLockSettings | null
): DspShiftModalIntent | null => {
  const id = getShiftModalTargetId(shift);
  if (!id) return null;

  if (shift.adminCard) {
    return 'view';
  }

  if (shift.status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return 'queued';
  }

  if (shift.status === SHIFT_STATUS.SCHEDULED) {
    return 'edit';
  }

  if (shift.status === SHIFT_STATUS.RUNNING) {
    return 'ongoing';
  }

  const isDraft = shift.draft === true || shift.status === SHIFT_STATUS.DRAFT;
  if (isDraft) {
    return 'edit';
  }

  if (
    shift.status === SHIFT_STATUS.CANCELLED ||
    shift.status === SHIFT_STATUS.IN_REVIEW
  ) {
    return 'view';
  }

  if (shift.status === SHIFT_STATUS.COMPLETED) {
    const locked = isCompletedShiftLocked(
      shift.submittedAt ?? shift.endedAt,
      lockSettings
    );
    return locked ? 'view' : 'edit';
  }

  if (
    shift.status === SHIFT_STATUS.APPROVED ||
    shift.status === SHIFT_STATUS.REJECTED
  ) {
    return 'view';
  }

  return 'view';
};

export const getQueuedShiftPath = (shift: ShiftModalTarget): string | null => {
  const id = getShiftModalTargetId(shift);
  if (!id) return null;
  return ROUTES.QUEUED_SHIFT.navigatePath?.(id) ?? null;
};

export const getShiftModalCopy = (
  intent: DspShiftModalIntent,
  t: TFunction<'dsp'>
): { title: string; subtitle: string } => {
  switch (intent) {
    case 'create':
      return {
        title: t('shiftModal.create.title'),
        subtitle: t('shiftModal.create.subtitle')
      };
    case 'ongoing':
      return {
        title: t('shiftModal.ongoing.title'),
        subtitle: t('shiftModal.ongoing.subtitle')
      };
    case 'edit':
      return {
        title: t('shiftModal.edit.title'),
        subtitle: t('shiftModal.edit.subtitle')
      };
    case 'view':
      return {
        title: t('shiftModal.view.title'),
        subtitle: t('shiftModal.view.subtitle')
      };
    case 'queued':
      return {
        title: t('shiftModal.queued.title'),
        subtitle: t('shiftModal.queued.subtitle')
      };
    default:
      return {
        title: t('shiftModal.default.title'),
        subtitle: t('shiftModal.default.subtitle')
      };
  }
};
