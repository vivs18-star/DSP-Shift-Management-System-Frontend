import type { AccountDeletionState } from '@api/types/accountDeletion.dto';

/**
 * Returns the ISO date of a pending deletion request, or null when the user
 * can still start one. Drives the "Deletion requested on [date]" status.
 */
export const getPendingDeletionRequestedAt = (
  state: AccountDeletionState | null | undefined
): string | null => {
  if (!state?.pending) return null;
  const requestedAt = state.requestedAt?.trim();
  return requestedAt ? requestedAt : null;
};

/** Trimmed reason for the API; omitted when blank (the API treats it as optional). */
export const buildAccountDeletionPayload = (
  reason: string,
  maxLength: number
): { reason?: string } => {
  const trimmed = reason.trim().slice(0, maxLength);
  return trimmed ? { reason: trimmed } : {};
};
