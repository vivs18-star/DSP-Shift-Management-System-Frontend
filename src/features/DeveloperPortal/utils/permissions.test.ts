import { describe, expect, it } from 'vitest';

import {
  PORTAL_PERMISSION,
  type DeveloperPortalSession,
  type PortalPermission,
  type PortalRole,
  type PortalUser
} from '@api/types/developerPortal.dto';

import {
  canApproveProduction,
  canGrantScopes,
  canManagePortalUsers,
  canViewRawSecrets,
  getAssignablePortalRoles,
  getPortalUserStatusActions
} from './permissions';

/** Same matrix as PORTAL_ROLE_PERMISSIONS in UnityDspAPI (what `/auth/me` returns). */
const PERMISSIONS: Record<PortalRole, PortalPermission[]> = {
  DEVELOPER: [PORTAL_PERMISSION.APPS_READ, PORTAL_PERMISSION.APPS_WRITE],
  TENANT_DEVELOPER_ADMIN: [
    PORTAL_PERMISSION.APPS_READ,
    PORTAL_PERMISSION.APPS_WRITE,
    PORTAL_PERMISSION.TEAM_READ,
    PORTAL_PERMISSION.TEAM_MANAGE
  ],
  ALTIS_SYSTEM_ADMIN: Object.values(PORTAL_PERMISSION)
};

const session = (role: PortalRole): DeveloperPortalSession => ({
  userId: `${role}-id`,
  email: `${role.toLowerCase()}@example.com`,
  role,
  orgId: role === 'ALTIS_SYSTEM_ADMIN' ? null : 'org-1',
  product: 'dev-portal',
  isInternal: role === 'ALTIS_SYSTEM_ADMIN',
  permissions: PERMISSIONS[role]
});

const user = (over: Partial<PortalUser> = {}): PortalUser => ({
  id: 'user-1',
  email: 'dev@example.com',
  firstName: null,
  lastName: null,
  role: 'DEVELOPER',
  status: 'PENDING_APPROVAL',
  orgId: 'org-1',
  statusChangedAt: null,
  lastLoginAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over
});

describe('developer portal permissions', () => {
  it('denies tenant admins production approval, scope grants, raw secrets and user approval', () => {
    const tenantAdmin = session('TENANT_DEVELOPER_ADMIN');
    expect(canApproveProduction(tenantAdmin)).toBe(false);
    expect(canGrantScopes(tenantAdmin)).toBe(false);
    expect(canViewRawSecrets(tenantAdmin)).toBe(false);
    expect(canManagePortalUsers(tenantAdmin)).toBe(false);
    expect(getAssignablePortalRoles(tenantAdmin, user())).toEqual([]);
  });

  it('denies developers every privileged capability', () => {
    const developer = session('DEVELOPER');
    expect(canApproveProduction(developer)).toBe(false);
    expect(canGrantScopes(developer)).toBe(false);
    expect(canViewRawSecrets(developer)).toBe(false);
    expect(canManagePortalUsers(developer)).toBe(false);
  });

  it('allows Altis admins every privileged capability', () => {
    const admin = session('ALTIS_SYSTEM_ADMIN');
    expect(canApproveProduction(admin)).toBe(true);
    expect(canGrantScopes(admin)).toBe(true);
    expect(canViewRawSecrets(admin)).toBe(true);
    expect(canManagePortalUsers(admin)).toBe(true);
    expect(getAssignablePortalRoles(admin, user())).toContain(
      'ALTIS_SYSTEM_ADMIN'
    );
  });

  it('treats a missing session or permission list as no access', () => {
    expect(canManagePortalUsers(null)).toBe(false);
    expect(canManagePortalUsers(undefined)).toBe(false);
    expect(
      canManagePortalUsers({
        permissions: undefined as unknown as PortalPermission[]
      })
    ).toBe(false);
  });

  it('never lets an Altis admin re-role themselves', () => {
    const admin = session('ALTIS_SYSTEM_ADMIN');
    expect(getAssignablePortalRoles(admin, user({ id: admin.userId }))).toEqual(
      []
    );
  });
});

describe('getPortalUserStatusActions', () => {
  it('offers approve and disable for a pending user with an org', () => {
    expect(getPortalUserStatusActions(user(), 'admin')).toEqual([
      { status: 'ENABLED', kind: 'approve' },
      { status: 'DISABLED', kind: 'disable' }
    ]);
  });

  it('does not offer approval for an external user without an org', () => {
    expect(getPortalUserStatusActions(user({ orgId: null }), 'admin')).toEqual([
      { status: 'DISABLED', kind: 'disable' }
    ]);
  });

  it('offers disable for an enabled user and enable for a disabled one', () => {
    expect(
      getPortalUserStatusActions(user({ status: 'ENABLED' }), 'admin')
    ).toEqual([{ status: 'DISABLED', kind: 'disable' }]);
    expect(
      getPortalUserStatusActions(user({ status: 'DISABLED' }), 'admin')
    ).toEqual([{ status: 'ENABLED', kind: 'enable' }]);
  });

  it('never offers disabling your own account', () => {
    expect(
      getPortalUserStatusActions(
        user({ id: 'admin', status: 'ENABLED', role: 'ALTIS_SYSTEM_ADMIN' }),
        'admin'
      )
    ).toEqual([]);
  });
});
