import { SHIFT_STATUS } from '@constant/index';
import type {
  AllVisitsResponse,
  eXPRESServiceClassification
} from '@api/types/visits.dto';
import type { OptionTypeGlobal } from '@lib/Common/Select';

export const SHIFT_PAGE_SIZE = 10;

/** Multiples of 3 so the 3-column card grid never ends with a gap. */
export const SHIFT_GRID_PAGE_SIZE_OPTIONS = [9, 18, 27, 36, 45];
export const SHIFT_GRID_PAGE_SIZE = SHIFT_GRID_PAGE_SIZE_OPTIONS[0];

export const SHIFT_MANAGEMENT_STATUSES = [
  SHIFT_STATUS.RUNNING,
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.REJECTED
] as const;

/** Visit entity fields only — DSP/patient come from joins; hadTwoToOneCare is computed server-side. */
export const SHIFT_MANAGEMENT_COLUMNS = [
  'patient',
  'startedAt',
  'endedAt',
  'scheduledStartAt',
  'scheduledEndAt',
  'dateOfService',
  'address',
  'serviceType',
  'status',
  'aiReviewEscalatedAt',
  'careSessionId',
  'endedAtEditedAt',
  'isManualTimeEntry',
  'eXPRESServiceClassification'
] as const;

export const SERVICE_CLASSIFICATION_OPTIONS: OptionTypeGlobal[] = [
  { value: 'ZC', label: 'ZC — 2:1 Same Agency' },
  { value: 'ZE', label: 'ZE — 2:1 Separate Agencies' },
  { value: 'NA', label: 'NA — 1:1' },
  { value: 'R3', label: 'R3 — 3:1 Support' },
  { value: 'RB', label: 'RB — 1:2 Support' }
];

/** Optional manual override at billing approval (NA/ZC/ZE come from EVV intervals). */
export const APPROVAL_SERVICE_CLASSIFICATION_OPTIONS: OptionTypeGlobal[] = [
  { value: 'R3', label: 'R3 — 3:1 Support' },
  { value: 'RB', label: 'RB — 1:2 Support' }
];

export const CLASSIFICATION_FILTER_OPTIONS: OptionTypeGlobal[] =
  SERVICE_CLASSIFICATION_OPTIONS.map((option) => ({
    value: option.value,
    label: String(option.value)
  }));

export type ShiftStatusTabId =
  | 'ALL'
  | 'COMPLETED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'REJECTED';

export type ShiftStatusBadgeKey =
  | 'escalated'
  | 'running'
  | 'approved'
  | 'rejected'
  | 'completed';

export const getStatusesForTab = (tab: ShiftStatusTabId): string[] => {
  switch (tab) {
    case 'COMPLETED':
      return [SHIFT_STATUS.COMPLETED];
    case 'APPROVED':
      return [SHIFT_STATUS.APPROVED];
    case 'IN_PROGRESS':
      return [SHIFT_STATUS.RUNNING];
    case 'REJECTED':
      return [SHIFT_STATUS.REJECTED];
    case 'ALL':
    default:
      return [...SHIFT_MANAGEMENT_STATUSES];
  }
};

export const getShiftAiReviewEscalatedAt = (
  shift: Partial<AllVisitsResponse> | Record<string, unknown>
): string | null | undefined =>
  (shift as { aiReviewEscalatedAt?: string | null }).aiReviewEscalatedAt;

export const getShiftStatusBadge = (
  status: string,
  aiReviewEscalatedAt?: string | null
): { key: ShiftStatusBadgeKey | 'raw'; className: string; rawLabel?: string } => {
  if (aiReviewEscalatedAt && status === SHIFT_STATUS.COMPLETED) {
    return {
      key: 'escalated',
      className:
        'bg-orange-100 border border-orange-300 text-orange-700 dark:text-orange-400 dark:bg-orange-900/40 dark:border-orange-700'
    };
  }

  switch (status) {
    case SHIFT_STATUS.RUNNING:
      return {
        key: 'running',
        className:
          'bg-sky-100 border border-sky-300 text-sky-700 dark:text-sky-300 dark:bg-sky-900/40 dark:border-sky-700'
      };
    case SHIFT_STATUS.APPROVED:
      return {
        key: 'approved',
        className:
          'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700'
      };
    case SHIFT_STATUS.REJECTED:
      return {
        key: 'rejected',
        className:
          'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700'
      };
    case SHIFT_STATUS.COMPLETED:
      return {
        key: 'completed',
        className:
          'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700'
      };
    default:
      return {
        key: 'raw',
        className:
          'bg-muted border border-border text-muted-foreground',
        rawLabel: status
      };
  }
};

/** Stored at approval, otherwise auto-derived from staffing intervals (NA / ZC / ZE). */
export const getEffectiveServiceClassification = (
  shift: Pick<
    Partial<AllVisitsResponse>,
    'eXPRESServiceClassification' | 'derivedEXPRESServiceClassification'
  >
): eXPRESServiceClassification | null | undefined =>
  shift.eXPRESServiceClassification ??
  shift.derivedEXPRESServiceClassification ??
  null;

export const getClassificationLabel = (
  code: eXPRESServiceClassification | null | undefined
): string => {
  if (!code) return '—';
  const match = SERVICE_CLASSIFICATION_OPTIONS.find(
    (option) => option.value === code
  );
  return match ? String(match.label) : code;
};

export const resolveEffectiveShiftStatus = (shift: {
  status?: string;
  draft?: boolean;
}): string =>
  shift.status ||
  (shift.draft ? SHIFT_STATUS.DRAFT : SHIFT_STATUS.COMPLETED);

/** Bulk approve / kick-back apply only to completed shifts (billing rules). */
export const canBulkApproveOrKickBack = (shift: {
  status?: string;
  draft?: boolean;
}): boolean =>
  resolveEffectiveShiftStatus(shift) === SHIFT_STATUS.COMPLETED;

/**
 * Row/card selection is only useful for bulk billing actions.
 * Terminal statuses (approved / rejected) and in-progress shifts are not selectable.
 */
export const canSelectShift = canBulkApproveOrKickBack;
