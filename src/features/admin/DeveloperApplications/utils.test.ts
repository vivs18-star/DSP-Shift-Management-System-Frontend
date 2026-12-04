import { describe, expect, it } from 'vitest';

import {
  getCredentialStatusKey,
  getSandboxCredentialActions
} from './utils';

import type { DeveloperApplicationCredential } from '@api/types/developerApplications.dto';

const credential = (
  overrides: Partial<DeveloperApplicationCredential> = {}
): DeveloperApplicationCredential => ({
  id: 'cred-1',
  environment: 'sandbox',
  keyPrefix: 'rg_sandbox_abcdef123456',
  maskedKey: 'rg_sandbox_abcdef123456_****',
  status: 'ACTIVE',
  revokedReason: null,
  revokedAt: null,
  lastUsedAt: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  ...overrides
});

const full = { canCreate: true, canEdit: true };

describe('getSandboxCredentialActions', () => {
  it('offers only issue when an active application has no credential', () => {
    expect(
      getSandboxCredentialActions(
        { status: 'ACTIVE', sandboxCredential: null },
        full
      )
    ).toEqual({ canIssue: true, canRotate: false, canRevoke: false });
  });

  it('offers rotate and revoke once a credential is active', () => {
    expect(
      getSandboxCredentialActions(
        { status: 'ACTIVE', sandboxCredential: credential() },
        full
      )
    ).toEqual({ canIssue: false, canRotate: true, canRevoke: true });
  });

  it('only allows revoking on a disabled application', () => {
    expect(
      getSandboxCredentialActions(
        { status: 'DISABLED', sandboxCredential: credential() },
        full
      )
    ).toEqual({ canIssue: false, canRotate: false, canRevoke: true });
    expect(
      getSandboxCredentialActions(
        { status: 'DISABLED', sandboxCredential: null },
        full
      )
    ).toEqual({ canIssue: false, canRotate: false, canRevoke: false });
  });

  it('follows the SETTINGS create/edit permissions like the API', () => {
    expect(
      getSandboxCredentialActions(
        { status: 'ACTIVE', sandboxCredential: null },
        { canCreate: false, canEdit: true }
      ).canIssue
    ).toBe(false);
    expect(
      getSandboxCredentialActions(
        { status: 'ACTIVE', sandboxCredential: credential() },
        { canCreate: true, canEdit: false }
      )
    ).toEqual({ canIssue: false, canRotate: false, canRevoke: false });
  });
});

describe('getCredentialStatusKey', () => {
  it('distinguishes active, rotated and revoked credentials', () => {
    expect(getCredentialStatusKey(credential())).toBe('active');
    expect(
      getCredentialStatusKey(
        credential({ status: 'REVOKED', revokedReason: 'ROTATED' })
      )
    ).toBe('rotated');
    expect(
      getCredentialStatusKey(
        credential({ status: 'REVOKED', revokedReason: 'REVOKED' })
      )
    ).toBe('revoked');
  });
});
