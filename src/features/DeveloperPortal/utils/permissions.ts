import {
  PORTAL_PERMISSION,
  PORTAL_ROLE,
  PORTAL_USER_STATUS,
  type DeveloperPortalSession,
  type PortalPermission,
  type PortalRole,
  type PortalUser,
  type PortalUserStatus
} from '@api/types/developerPortal.dto';

type SessionLike = Pick<DeveloperPortalSession, 'permissions'> | null | undefined;

/**
 * Permission checks for showing Developer Portal controls. The API enforces
 * every permission on its own; these only decide what the UI offers.
 */
export const hasPortalPermission = (
  session: SessionLike,
  permission: PortalPermission
): boolean =>
  Array.isArray(session?.permissions) &&
  session.permissions.includes(permission);

/** Approve / enable / disable portal users (Altis admin only). */
export const canManagePortalUsers = (session: SessionLike): boolean =>
  hasPortalPermission(session, PORTAL_PERMISSION.USERS_APPROVE);

/** Assign any portal role, including internal ones (Altis admin only). */
export const canAssignPortalRoles = (session: SessionLike): boolean =>
  hasPortalPermission(session, PORTAL_PERMISSION.ROLES_ASSIGN);

export const canApproveProduction = (session: SessionLike): boolean =>
  hasPortalPermission(session, PORTAL_PERMISSION.PRODUCTION_APPROVE);

export const canGrantScopes = (session: SessionLike): boolean =>
  hasPortalPermission(session, PORTAL_PERMISSION.SCOPES_GRANT);

export const canViewRawSecrets = (session: SessionLike): boolean =>
  hasPortalPermission(session, PORTAL_PERMISSION.SECRETS_VIEW_RAW);

/**
 * Status actions an Altis admin can take on a user. Pending users can be
 * approved, enabled users disabled, disabled users re-enabled. Nobody can
 * disable their own account.
 */
export type PortalUserStatusAction = {
  status: Extract<PortalUserStatus, 'ENABLED' | 'DISABLED'>;
  kind: 'approve' | 'enable' | 'disable';
};

export const getPortalUserStatusActions = (
  user: Pick<PortalUser, 'id' | 'status' | 'role' | 'orgId'>,
  currentUserId: string | null | undefined
): PortalUserStatusAction[] => {
  const isSelf = !!currentUserId && user.id === currentUserId;
  // The API refuses to enable an external account that has no org.
  const canEnable =
    user.role === PORTAL_ROLE.ALTIS_SYSTEM_ADMIN || !!user.orgId;

  const actions: PortalUserStatusAction[] = [];

  if (user.status === PORTAL_USER_STATUS.PENDING_APPROVAL && canEnable) {
    actions.push({ status: 'ENABLED', kind: 'approve' });
  }
  if (user.status === PORTAL_USER_STATUS.DISABLED && canEnable) {
    actions.push({ status: 'ENABLED', kind: 'enable' });
  }
  if (user.status !== PORTAL_USER_STATUS.DISABLED && !isSelf) {
    actions.push({ status: 'DISABLED', kind: 'disable' });
  }

  return actions;
};

/**
 * Roles the current session may hand out to `target`. Altis admins can assign
 * any role except to themselves; everyone else (tenant admins included) gets
 * no role controls on the admin screen.
 */
export const getAssignablePortalRoles = (
  session:
    | (Pick<DeveloperPortalSession, 'permissions'> & { userId?: string })
    | null
    | undefined,
  target: Pick<PortalUser, 'id'>
): PortalRole[] => {
  if (!canAssignPortalRoles(session)) return [];
  if (session?.userId && session.userId === target.id) return [];
  return [
    PORTAL_ROLE.DEVELOPER,
    PORTAL_ROLE.TENANT_DEVELOPER_ADMIN,
    PORTAL_ROLE.ALTIS_SYSTEM_ADMIN
  ];
};

export const PORTAL_ROLE_LABELS: Record<PortalRole, string> = {
  DEVELOPER: 'Developer',
  TENANT_DEVELOPER_ADMIN: 'Tenant developer admin',
  ALTIS_SYSTEM_ADMIN: 'Altis system admin'
};

export const PORTAL_STATUS_LABELS: Record<PortalUserStatus, string> = {
  PENDING_APPROVAL: 'Pending approval',
  ENABLED: 'Enabled',
  DISABLED: 'Disabled'
};
