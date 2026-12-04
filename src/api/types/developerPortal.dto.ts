/**
 * Developer Portal contract (UnityDspAPI #836, `src/modules/developer-portal`).
 *
 * Portal accounts are separate from DSP/Admin users: they have their own
 * token, their own roles and exactly one organization per session.
 */

export const PORTAL_ROLE = {
  /** External developer: works inside exactly one organization. */
  DEVELOPER: 'DEVELOPER',
  /** External tenant admin: manages their own org's team and apps only. */
  TENANT_DEVELOPER_ADMIN: 'TENANT_DEVELOPER_ADMIN',
  /** Internal Altis role: approves users/apps/production across orgs. */
  ALTIS_SYSTEM_ADMIN: 'ALTIS_SYSTEM_ADMIN'
} as const;

export type PortalRole = (typeof PORTAL_ROLE)[keyof typeof PORTAL_ROLE];

export const PORTAL_USER_STATUS = {
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
} as const;

export type PortalUserStatus =
  (typeof PORTAL_USER_STATUS)[keyof typeof PORTAL_USER_STATUS];

export const PORTAL_PERMISSION = {
  APPS_READ: 'apps:read',
  APPS_WRITE: 'apps:write',
  TEAM_READ: 'team:read',
  TEAM_MANAGE: 'team:manage',
  USERS_APPROVE: 'users:approve',
  ROLES_ASSIGN: 'roles:assign',
  PRODUCTION_APPROVE: 'production:approve',
  SCOPES_GRANT: 'scopes:grant',
  SECRETS_VIEW_RAW: 'secrets:view-raw',
  ROUTES_ASSIGN: 'routes:assign',
  ORGS_CROSS_ACCESS: 'orgs:cross-access'
} as const;

export type PortalPermission =
  (typeof PORTAL_PERMISSION)[keyof typeof PORTAL_PERMISSION];

/** Backend `successResponse` envelope. */
export interface PortalEnvelope<T> {
  data: T;
  message: string;
}

export interface PortalOrganization {
  id: string;
  name: string;
}

/** `GET /developer-portal/auth/me` (and `session` in the login response). */
export interface DeveloperPortalSession {
  userId: string;
  email: string;
  role: PortalRole;
  /** The single session org; null only for ALTIS_SYSTEM_ADMIN. */
  orgId: string | null;
  product: string;
  isInternal: boolean;
  permissions: PortalPermission[];
  /** Only returned by `/auth/me`. */
  organization?: PortalOrganization | null;
}

export interface DeveloperPortalLoginPayload {
  email: string;
  password: string;
}

export interface DeveloperPortalLoginResult {
  accessToken: string;
  tokenType: string;
  /** Seconds. */
  expiresIn: number;
  session: DeveloperPortalSession;
}

export interface DeveloperPortalRegisterPayload {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  /** Existing organization (customer) id the account belongs to. */
  orgId: string;
}

export interface DeveloperPortalRegisterResult {
  status: PortalUserStatus;
}

/** Public portal user shape returned by team and admin endpoints. */
export interface PortalUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: PortalRole;
  status: PortalUserStatus;
  orgId: string | null;
  statusChangedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PortalUsersFilters {
  orgId?: string;
  status?: PortalUserStatus;
}
