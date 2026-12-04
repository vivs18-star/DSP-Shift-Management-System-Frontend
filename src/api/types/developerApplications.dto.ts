/**
 * Mirrors the `/developer-applications` contract of the API
 * (`src/modules/developer-applications` in UnityDspAPI).
 */

export type DeveloperApplicationStatus = 'ACTIVE' | 'DISABLED';

export type DeveloperCredentialStatus = 'ACTIVE' | 'REVOKED';

/** Production credentials are a follow-on; only Sandbox exists today. */
export type DeveloperCredentialEnvironment = 'sandbox';

export type DeveloperCredentialRevokedReason = 'ROTATED' | 'REVOKED';

/** Masked credential view. The secret is never part of it. */
export interface DeveloperApplicationCredential {
  id: string;
  environment: DeveloperCredentialEnvironment;
  keyPrefix: string;
  maskedKey: string;
  status: DeveloperCredentialStatus;
  revokedReason: DeveloperCredentialRevokedReason | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperApplication {
  id: string;
  name: string;
  description: string | null;
  orgId: string;
  product: string;
  status: DeveloperApplicationStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  /** The active Sandbox credential, or null when none is active. */
  sandboxCredential: DeveloperApplicationCredential | null;
}

export interface DeveloperApplicationDetail extends DeveloperApplication {
  /** Every credential of the application, newest first. */
  credentials: DeveloperApplicationCredential[];
}

export interface CreateDeveloperApplicationPayload {
  name: string;
  description?: string;
}

/**
 * Returned by issue and rotate. `apiKey` is the full secret and is shown
 * exactly once: keep it in component state only, never in a cache or store.
 */
export interface IssuedSandboxCredential {
  applicationId: string;
  orgId: string;
  credential: DeveloperApplicationCredential;
  apiKey: string;
}

export type DeveloperApplicationsEnvelope<T> = {
  data: T;
  message: string;
};
