import type {
  BillingNotReadyErrorDTO,
  BillingReadinessIssueDTO,
  FlaggedTimesheetDTO
} from '@api/types/visits.dto';

/** Error code the API sends with the 422 billing export response. */
export const BILLING_NOT_READY_CODE = 'BILLING_NOT_READY';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const toReason = (value: unknown): BillingReadinessIssueDTO | null => {
  if (!isRecord(value)) return null;
  const message = typeof value.message === 'string' ? value.message : '';
  const code = typeof value.code === 'string' ? value.code : '';
  if (!message && !code) return null;
  return { code, message: message || code };
};

const toFlagged = (value: unknown): FlaggedTimesheetDTO | null => {
  if (!isRecord(value) || typeof value.visitId !== 'string') return null;
  const reasons = Array.isArray(value.reasons)
    ? value.reasons
        .map(toReason)
        .filter((reason): reason is BillingReadinessIssueDTO => !!reason)
    : [];
  return {
    visitId: value.visitId,
    dspName: typeof value.dspName === 'string' ? value.dspName : 'N/A',
    clientName: typeof value.clientName === 'string' ? value.clientName : 'N/A',
    date: typeof value.date === 'string' ? value.date : null,
    reasons
  };
};

/**
 * Reads the structured 422 "not ready to bill" response of the billing
 * export endpoints (`POST /visit/billing-export` and
 * `POST /integrations/eXPRES/billing-csv`). Returns null for any other error.
 */
export const parseBillingNotReadyError = (
  error: unknown
): BillingNotReadyErrorDTO | null => {
  if (!isRecord(error)) return null;
  const response = error.response;
  if (!isRecord(response) || response.status !== 422) return null;
  const data = response.data;
  if (!isRecord(data) || data.code !== BILLING_NOT_READY_CODE) return null;

  const flagged = Array.isArray(data.flagged)
    ? data.flagged
        .map(toFlagged)
        .filter((item): item is FlaggedTimesheetDTO => !!item)
    : [];

  return {
    code: BILLING_NOT_READY_CODE,
    message: typeof data.message === 'string' ? data.message : '',
    flagged,
    validCount: typeof data.validCount === 'number' ? data.validCount : 0,
    flaggedCount:
      typeof data.flaggedCount === 'number'
        ? data.flaggedCount
        : flagged.length
  };
};

/** The readiness flags of a billing report row (empty when ready). */
export const getRowBillingFlags = (row: {
  flags?: BillingReadinessIssueDTO[] | null;
}): BillingReadinessIssueDTO[] =>
  Array.isArray(row.flags) ? row.flags.filter(Boolean) : [];
