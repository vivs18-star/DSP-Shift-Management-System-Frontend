import { SHIFT_STATUS } from '@constant/index';

export function getFamilyShiftStatusBadge(
  status: string,
  t: (key: string) => string
): {
  label: string;
  className: string;
} {
  switch (status) {
    case SHIFT_STATUS.RUNNING:
      return {
        label: t('modals.completedShifts.status.running'),
        className:
          'bg-sky-100 border border-sky-300 text-sky-700 dark:text-sky-300 dark:bg-sky-900/40 dark:border-sky-700'
      };
    case SHIFT_STATUS.APPROVED:
      return {
        label: t('modals.completedShifts.status.approved'),
        className:
          'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700'
      };
    case SHIFT_STATUS.REJECTED:
      return {
        label: t('modals.completedShifts.status.rejected'),
        className:
          'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700'
      };
    case SHIFT_STATUS.COMPLETED:
    default:
      return {
        label:
          status === SHIFT_STATUS.COMPLETED
            ? t('modals.completedShifts.status.completed')
            : status,
        className:
          'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700'
      };
  }
}

export function canFamilyReportOnShift(status: string): boolean {
  return status === SHIFT_STATUS.RUNNING || status === SHIFT_STATUS.COMPLETED;
}
