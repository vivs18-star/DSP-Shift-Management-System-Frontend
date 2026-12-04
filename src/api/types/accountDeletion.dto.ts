/**
 * Profile Settings → Account → Delete Account.
 * Mirrors UnityDspAPI `GET/POST /account-deletion-request`.
 */
export type AccountDeletionState = {
  pending: boolean;
  /** ISO timestamp of the pending request, or null when none is pending. */
  requestedAt: string | null;
  ticketId: string | null;
  ticketNumber: string | null;
  status: string | null;
};

export type CreateAccountDeletionRequestPayload = {
  reason?: string;
};

/** API validation limit for the optional reason (ACCOUNT_DELETION_REASON_MAX_LENGTH). */
export const ACCOUNT_DELETION_REASON_MAX_LENGTH = 1000;

/** `GET /public/app-config` — readable before sign-in. */
export type PublicAppConfig = {
  privacyPolicyUrl: string;
};
