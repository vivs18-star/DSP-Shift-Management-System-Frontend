export interface DashboardStatsDTO {
  activeDSPs: number;
  activeClients: number;
  activeCareCoordinators: number;
  totalDSPs: number;
  totalClients: number;
  totalCareCoordinators: number;
}

export type AdminDashboardWidgetKey =
  | 'STATS_OVERVIEW'
  | 'QUICK_ACTIONS'
  | 'ANNOUNCEMENTS'
  | 'MY_ACTIONS'
  | 'PENDING_HOURS'
  | 'BILLING_SNAPSHOT'
  | 'REPORTS_STATS'
  | 'SAVED_REPORT_SUMMARIES'
  | 'SUPPORT_TICKETS'
  | 'RECENT_VISITS'
  | 'UPCOMING_EVENTS'
  | 'AI_ASSIST_SUMMARY'
  | 'UNREAD_MESSAGES'
  | 'EMAIL_ALERTS';

export type AdminDashboardLayoutSource =
  | 'USER_OVERRIDE'
  | 'ORG_ROLE_DEFAULT'
  | 'ORG_DEFAULT'
  | 'SYSTEM_DEFAULT';

export type AdminDashboardWidgetSpan = 'full' | 'half';

export interface AdminDashboardWidgetPlacementDTO {
  key: AdminDashboardWidgetKey;
  order: number;
  /** Full row (default) or half width on md+ for side-by-side pairs. */
  span?: AdminDashboardWidgetSpan;
}

export interface AdminDashboardWidgetCatalogItemDTO {
  key: AdminDashboardWidgetKey;
  rbacModule: string;
}

/** Quick-action buckets; mirror the admin left-nav sections, in nav order. */
export type AdminDashboardQuickActionCategory =
  | 'OVERVIEW'
  | 'PEOPLE'
  | 'SCHEDULING'
  | 'COMPLIANCE_TRAINING'
  | 'COMMUNICATION'
  | 'RECORDS'
  | 'AI'
  | 'BILLING'
  | 'SETTINGS';

export interface AdminDashboardQuickActionItemDTO {
  /** Route of the tile; also the key used by `disabledQuickActionPaths`. */
  path: string;
  label: string;
  category: AdminDashboardQuickActionCategory | string;
  rbacModule: string;
  categoryOrder: number;
  order: number;
  disabled: boolean;
}

export interface AdminDashboardQuickActionGroupDTO {
  category: AdminDashboardQuickActionCategory | string;
  /** Section header label, e.g. "Compliance & Training". */
  label: string;
  categoryOrder: number;
  /** Sorted alphabetically (case-insensitive) by the API. */
  items: AdminDashboardQuickActionItemDTO[];
}

export interface AdminDashboardLayoutDTO {
  widgets: AdminDashboardWidgetPlacementDTO[];
  disabledQuickActionPaths?: string[];
  /**
   * Quick actions grouped by left-nav bucket (nav order). Absent on older
   * API versions; the dashboard then falls back to grouping locally.
   */
  quickActionGroups?: AdminDashboardQuickActionGroupDTO[] | null;
  source: AdminDashboardLayoutSource;
  roleSlug: string;
  canManageOrgDefault: boolean;
}

export interface AdminDashboardWidgetCatalogDTO {
  widgets: AdminDashboardWidgetCatalogItemDTO[];
}

export interface SaveAdminDashboardLayoutPayload {
  widgets: AdminDashboardWidgetPlacementDTO[];
  disabledQuickActionPaths?: string[];
}

export interface SaveAdminDashboardQuickActionPreferencesPayload {
  disabledPaths: string[];
}

export type AdminDashboardManageScope = 'ORG_ROLE_DEFAULT' | 'USER_OVERRIDE';

export interface AdminDashboardManageRoleDTO {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
  hasRoleDefault: boolean;
}

export interface AdminDashboardManageRolesDTO {
  roles: AdminDashboardManageRoleDTO[];
}

export interface AdminDashboardManageUserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleSlug: string;
  roleName: string;
  hasUserOverride: boolean;
}

export interface AdminDashboardManageUsersDTO {
  users: AdminDashboardManageUserDTO[];
}

export interface AdminDashboardManagedLayoutDTO {
  widgets: AdminDashboardWidgetPlacementDTO[];
  disabledQuickActionPaths?: string[];
  source: AdminDashboardLayoutSource;
  scope: AdminDashboardManageScope;
  scopeKey: string;
  roleSlug: string;
  userId?: string;
  label: string;
  canManage: boolean;
}

export interface SaveManagedRoleDashboardLayoutPayload {
  roleSlug: string;
  widgets: AdminDashboardWidgetPlacementDTO[];
}

export interface SaveManagedUserDashboardLayoutPayload {
  userId: string;
  widgets: AdminDashboardWidgetPlacementDTO[];
  disabledQuickActionPaths?: string[];
}
