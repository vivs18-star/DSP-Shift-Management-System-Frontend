import {
  USER_ROLE,
  SYSTEM_ROLE_SLUGS,
  effectiveAdminPortalRoleSlug,
  isFamilyPortalRole
} from '@api/types/user.dto';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import { isReviewQueueReviewerRole } from '@config/reviewQueueAccess';
import { ROUTES } from '@constant/routesPath';

import type { PermissionsMap } from '@redux/ducks/user';

type RouteTables = {
  routeToModule: Record<string, string>;
  systemOnlyRoutes: Set<string>;
  /** Human Review Queue: only the API's reviewer roles may open these. */
  reviewerOnlyRoutes: Set<string>;
  /** Redirect-only short URLs; each lands on a route that is itself role-checked. */
  redirectAliasRoutes: string[];
  superadminExcludedRoutes: Set<string>;
  adminRoutesPriority: string[];
  staticRoutesByRole: Record<string, string[]>;
  dynamicRoutesByRole: Record<string, string[]>;
  noAccessPath: string;
  changePasswordRequiredPath: string;
};

let cachedTables: RouteTables | null = null;

/**
 * Built on first call rather than at module load. `routesPath` statically imports the
 * login page, which reaches this module, so touching `ROUTES` during module evaluation
 * throws `Cannot access 'ROUTES' before initialization` on that circular edge.
 */
const getTables = (): RouteTables => {
  if (cachedTables) return cachedTables;

  cachedTables = {
    routeToModule: {
      [ROUTES.ADMIN_DASHBOARD.path]: 'DASHBOARD',
      [ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path]: 'DSP_MANAGEMENT',
      [ROUTES.ADMIN_DSP_DETAIL.path]: 'DSP_MANAGEMENT',
      [ROUTES.ADMIN_DSP_MATCH.path]: 'DSP_MANAGEMENT',
      [ROUTES.ADMIN_CREATE_USER.path]: 'DSP_MANAGEMENT',
      [ROUTES.ADMIN_UPDATE_USER.path]: 'DSP_MANAGEMENT',
      [ROUTES.ADMIN_CLIENT_MANAGEMENT.path]: 'CLIENTS',
      [ROUTES.ADMIN_CREATE_CLIENT.path]: 'CLIENTS',
      [ROUTES.ADMIN_EDIT_CLIENT.path]: 'CLIENTS',
      [ROUTES.ADMIN_VIEW_CLIENT.path]: 'CLIENTS',
      [ROUTES.ADMIN_CARE_COORDINATORS.path]: 'CARE_COORDINATORS',
      [ROUTES.ADMIN_SYSTEM_SETTINGS.path]: 'SETTINGS',
      [ROUTES.ADMIN_DEVELOPER_APPLICATIONS.path]: 'SETTINGS',
      [ROUTES.ADMIN_DEVELOPER_APPLICATION_DETAIL.path]: 'SETTINGS',
      [ROUTES.ADMIN_CERTIFICATIONS_LICENSES.path]: 'CERTIFICATIONS_LICENSES',
      [ROUTES.ADMIN_CONTINUING_EDUCATION.path]: 'CONTINUING_EDUCATION',
      [ROUTES.ADMIN_EMAIL_ALERT_SYSTEM.path]: 'EMAIL_ALERTS',
      [ROUTES.ADMIN_FILES.path]: 'FILES',
      [ROUTES.ADMIN_DOCUMENT_REVIEW.path]: 'FILES',
      [ROUTES.ADMIN_ALL_USERS.path]: 'USERS',
      [ROUTES.ADMIN_RESPONSIBLE_PARTIES.path]: 'USERS',
      [ROUTES.ADMIN_GROUPS.path]: 'GROUPS',
      [ROUTES.ADMIN_WORKFLOWS.path]: 'WORKFLOWS',
      [ROUTES.ADMIN_FORM_BUILDER.path]: 'FORM_BUILDER',
      [ROUTES.ADMIN_FORMS.path]: 'FORMS',
      [ROUTES.ADMIN_ACTION_CENTER.path]: 'ACTION_CENTER',
      [ROUTES.ADMIN_CHAT.path]: 'MESSAGES',
      [ROUTES.ADMIN_AI_ASSIST.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_AI_ASSIST_QUEUE.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_AI_ASSIST_ACTIVITY.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_AI_ANALYTICS.path]: 'AI_ANALYTICS',
      // The API's `/ai-audit` endpoints require AI_ASSIST (canView / canCreate).
      [ROUTES.ADMIN_AI_AUDIT.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_AI_AUDIT_RUN_DETAIL.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_SUMMARIZE_CLIENT_NOTES.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_SUMMARIZE_SHIFTS.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_SUMMARIZE_GOALS.path]: 'AI_ASSIST',
      [ROUTES.ADMIN_SUPPORT_TICKETS.path]: 'SUPPORT_TICKETS',
      [ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.path]: 'SUPPORT_TICKETS',
      [ROUTES.DSP_MY_TICKETS.path]: 'SUPPORT_TICKETS',
      [ROUTES.DSP_MY_TICKET_DETAIL.path]: 'SUPPORT_TICKETS',
      [ROUTES.FAMILY_SHIFT_NOTES.path]: 'WORK',
      [ROUTES.FAMILY_MESSAGES.path]: 'MESSAGES',
      [ROUTES.FAMILY_REPORTED_ISSUES.path]: 'SUPPORT_TICKETS',
      [ROUTES.FAMILY_REPORT_SUCCESS.path]: 'SUPPORT_TICKETS',
      [ROUTES.ADMIN_REPORTS.path]: 'REPORTS',
      [ROUTES.ADMIN_BILLING.path]: 'BILLING',
      [ROUTES.ADMIN_INTEGRATIONS.path]: 'BILLING',
      [ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path]: 'BILLING',
      [ROUTES.ADMIN_PENDING_HOURS_REPORT.path]: 'REPORTS',
      [ROUTES.ADMIN_AUDIT_LOGS.path]: 'AUDIT_LOGS',
      [ROUTES.ADMIN_ANNOUNCEMENTS.path]: 'ANNOUNCEMENTS',
      [ROUTES.ADMIN_RELEASE_UPDATES.path]: 'RELEASE_UPDATES',
      [ROUTES.ADMIN_TRAINING_HUB.path]: 'TRAINING_HUB',
      [ROUTES.ADMIN_EVENTS.path]: 'EVENTS',
      [ROUTES.ADMIN_VISITS.path]: 'WORK',
      // [ROUTES.ADMIN_SHIFT_SCHEDULING.path]: 'SHIFT_SCHEDULING',
      [ROUTES.ADMIN_DSP_AVAILABILITY.path]: 'DSP_AVAILABILITY',
      [ROUTES.ADMIN_BLACKOUT_TIMES.path]: 'BLACKOUT_TIMES',
      [ROUTES.ADMIN_SCHEDULE_SHIFTS.path]: 'SHIFT_SCHEDULING',
      [ROUTES.ADMIN_CAREGIVER_VISITS.path]: 'WORK'
    },

    systemOnlyRoutes: new Set([ROUTES.ADMIN_ROLES_PERMISSIONS.path]),

    reviewerOnlyRoutes: new Set([
      ROUTES.REVIEW_QUEUE.path,
      ROUTES.REVIEW_QUEUE_DETAIL.path
    ]),

    redirectAliasRoutes: [
      ROUTES.CLIENTS_ALIAS.path,
      ROUTES.CLIENT_DETAIL_ALIAS.path,
      ROUTES.DSP_CLIENTS_ALIAS.path,
      ROUTES.DSP_CLIENT_DETAIL_ALIAS.path,
      ROUTES.TRAINING_HUB_ALIAS.path,
      ROUTES.TRAINING_HUB_VIDEO_ALIAS.path,
      ROUTES.TRAINING_HUB_RESOURCE_ALIAS.path,
      ROUTES.ADMIN_SYSTEM_SETTINGS_ALIAS.path
    ],

    /** Assigned-forms consumption is for assignable roles (Admin, DSP, etc.), not SuperAdmin. */
    superadminExcludedRoutes: new Set([ROUTES.ADMIN_FORMS.path]),

    adminRoutesPriority: [
      ROUTES.ADMIN_DASHBOARD.path,
      ROUTES.ADMIN_CLIENT_MANAGEMENT.path,
      ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path,
      ROUTES.ADMIN_VISITS.path,
      ROUTES.ADMIN_ALL_USERS.path,
      ROUTES.ADMIN_RESPONSIBLE_PARTIES.path,
      ROUTES.ADMIN_CARE_COORDINATORS.path,
      ROUTES.ADMIN_REPORTS.path,
      ROUTES.ADMIN_BILLING.path,
      ROUTES.ADMIN_INTEGRATIONS.path,
      ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path,
      ROUTES.ADMIN_FILES.path,
      ROUTES.ADMIN_GROUPS.path,
      ROUTES.ADMIN_WORKFLOWS.path,
      ROUTES.ADMIN_FORMS.path,
      ROUTES.ADMIN_ACTION_CENTER.path,
      ROUTES.ADMIN_CHAT.path,
      ROUTES.ADMIN_AI_ASSIST.path,
      ROUTES.ADMIN_SUPPORT_TICKETS.path,
      ROUTES.ADMIN_AUDIT_LOGS.path,
      ROUTES.ADMIN_ANNOUNCEMENTS.path,
      ROUTES.ADMIN_RELEASE_UPDATES.path,
      ROUTES.ADMIN_TRAINING_HUB.path,
      ROUTES.ADMIN_EVENTS.path,
      ROUTES.ADMIN_SYSTEM_SETTINGS.path,
      ROUTES.ADMIN_CERTIFICATIONS_LICENSES.path,
      ROUTES.ADMIN_CONTINUING_EDUCATION.path,
      ROUTES.ADMIN_EMAIL_ALERT_SYSTEM.path
    ],

    staticRoutesByRole: {
      [USER_ROLE.DSP]: [
        ROUTES.DSP_MAIN.path,
        ROUTES.TRAINING_HUB.path,
        ROUTES.TRAINING_HUB_VIDEO.path,
        ROUTES.TRAINING_HUB_RESOURCE.path,
        ROUTES.DSP_CURRENT_SHIFT.path,
        ROUTES.CAREGIVER_DASHBOARD.path,
        ROUTES.CAREGIVER_ACTION_CENTER.path,
        ROUTES.CAREGIVER_MESSAGES.path,
        ROUTES.HOME_VISIT.path,
        ROUTES.DSP_SHIFT_LIST.path,
        ROUTES.DSP_FULL_SCHEDULE.path,
        ROUTES.NEW_SHIFT.path,
        ROUTES.NOTIFICATIONS.path,
        ROUTES.WHATS_NEW.path,
        ROUTES.PROFILE_SETTINGS.path,
        ROUTES.DSP_FORMS.path,
        ROUTES.DSP_EVENTS.path,
        ROUTES.DSP_MY_TICKETS.path,
        ROUTES.VISIT_DETAILS.path,
        ROUTES.CLIENTS.path,
        ROUTES.CLIENT_DETAIL.path,
        ROUTES.QUEUED_SHIFT.path
      ],
      [USER_ROLE.ADMIN]: [
        ROUTES.ADMIN_DASHBOARD.path,
        ROUTES.ADMIN_VISITS.path,
        // ROUTES.ADMIN_SHIFT_SCHEDULING.path,
        ROUTES.ADMIN_DSP_AVAILABILITY.path,
        ROUTES.ADMIN_BLACKOUT_TIMES.path,
        ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path,
        ROUTES.ADMIN_DSP_DETAIL.path,
        ROUTES.ADMIN_DSP_MATCH.path,
        ROUTES.ADMIN_CLIENT_MANAGEMENT.path,
        ROUTES.ADMIN_CARE_COORDINATORS.path,
        ROUTES.ADMIN_SYSTEM_SETTINGS.path,
        ROUTES.ADMIN_DEVELOPER_APPLICATIONS.path,
        ROUTES.ADMIN_CERTIFICATIONS_LICENSES.path,
        ROUTES.ADMIN_CONTINUING_EDUCATION.path,
        ROUTES.ADMIN_EMAIL_ALERT_SYSTEM.path,
        ROUTES.ADMIN_CREATE_USER.path,
        ROUTES.ADMIN_UPDATE_USER.path,
        ROUTES.ADMIN_CREATE_CLIENT.path,
        ROUTES.ADMIN_EDIT_CLIENT.path,
        ROUTES.ADMIN_VIEW_CLIENT.path,
        ROUTES.NOTIFICATIONS.path,
        ROUTES.WHATS_NEW.path,
        ROUTES.PROFILE_SETTINGS.path,
        ROUTES.ADMIN_CAREGIVER_VISITS.path,
        ROUTES.VISIT_DETAILS.path,
        ROUTES.ADMIN_REPORTS.path,
        ROUTES.ADMIN_BILLING.path,
        ROUTES.ADMIN_INTEGRATIONS.path,
        ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path,
        ROUTES.ADMIN_PENDING_HOURS_REPORT.path,
        ROUTES.ADMIN_ALL_USERS.path,
        ROUTES.ADMIN_RESPONSIBLE_PARTIES.path,
        ROUTES.ADMIN_AUDIT_LOGS.path,
        ROUTES.ADMIN_FILES.path,
        ROUTES.ADMIN_DOCUMENT_REVIEW.path,
        ROUTES.ADMIN_ROLES_PERMISSIONS.path,
        ROUTES.ADMIN_GROUPS.path,
        ROUTES.ADMIN_WORKFLOWS.path,
        ROUTES.ADMIN_FORM_BUILDER.path,
        ROUTES.ADMIN_FORMS.path,
        ROUTES.ADMIN_ACTION_CENTER.path,
        ROUTES.REVIEW_QUEUE.path,
        ROUTES.ADMIN_CHAT.path,
        ROUTES.ADMIN_AI_ASSIST.path,
        ROUTES.ADMIN_AI_ASSIST_QUEUE.path,
        ROUTES.ADMIN_AI_ASSIST_ACTIVITY.path,
        ROUTES.ADMIN_AI_ANALYTICS.path,
        ROUTES.ADMIN_AI_AUDIT.path,
        ROUTES.ADMIN_SUMMARIZE_CLIENT_NOTES.path,
        ROUTES.ADMIN_SUMMARIZE_SHIFTS.path,
        ROUTES.ADMIN_SUMMARIZE_GOALS.path,
        ROUTES.ADMIN_SUPPORT_TICKETS.path,
        ROUTES.ADMIN_ANNOUNCEMENTS.path,
        ROUTES.ADMIN_RELEASE_UPDATES.path,
        ROUTES.ADMIN_TRAINING_HUB.path,
        ROUTES.ADMIN_EVENTS.path,
        ROUTES.NO_ACCESS.path
      ],
      [USER_ROLE.CARE_COORDINATOR]: [
        ROUTES.SUPERVISOR_DASHBOARD.path,
        ROUTES.PROFILE_SETTINGS.path,
        ROUTES.NOTIFICATIONS.path,
        ROUTES.WHATS_NEW.path,
        ROUTES.ADMIN_SUPPORT_TICKETS.path,
        ROUTES.REVIEW_QUEUE.path
      ],
      [USER_ROLE.FAMILY]: [
        ROUTES.FAMILY_SHIFT_NOTES.path,
        ROUTES.FAMILY_REPORTED_ISSUES.path,
        ROUTES.FAMILY_MESSAGES.path,
        ROUTES.FAMILY_REPORT_SUCCESS.path,
        ROUTES.PROFILE_SETTINGS.path,
        ROUTES.NOTIFICATIONS.path,
        ROUTES.WHATS_NEW.path,
        ROUTES.NO_ACCESS.path
      ]
    },

    dynamicRoutesByRole: {
      [USER_ROLE.DSP]: [
        ROUTES.CAREGIVER_DASHBOARD.path,
        ROUTES.EDIT_VISIT.path,
        ROUTES.ONGOING_SHIFT.path,
        ROUTES.QUEUED_SHIFT.path,
        ROUTES.TIME_CARD_ADJUSTMENT_RESOLVE.path,
        ROUTES.DSP_MY_TICKET_DETAIL.path
      ],
      [USER_ROLE.ADMIN]: [
        ROUTES.ADMIN_DASHBOARD.path,
        ROUTES.ADMIN_VISITS.path,
        ROUTES.ADMIN_AUDIT_LOG_DETAILS.path,
        ROUTES.ADMIN_AI_AUDIT_RUN_DETAIL.path,
        ROUTES.ADMIN_DSP_DETAIL.path,
        ROUTES.ADMIN_SCHEDULE_SHIFTS.path,
        ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.path,
        ROUTES.ADMIN_DEVELOPER_APPLICATION_DETAIL.path,
        ROUTES.TIME_CARD_ADJUSTMENT_RESOLVE.path,
        ROUTES.BLACKOUT_EXCEPTION_RESOLVE.path,
        ROUTES.REVIEW_QUEUE_DETAIL.path
      ],
      [USER_ROLE.CARE_COORDINATOR]: [
        ROUTES.SUPERVISOR_DASHBOARD.path,
        ROUTES.TIME_CARD_ADJUSTMENT_RESOLVE.path,
        ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.path,
        ROUTES.REVIEW_QUEUE_DETAIL.path
      ]
    },

    noAccessPath: ROUTES.NO_ACCESS.path,
    changePasswordRequiredPath: ROUTES.CHANGE_PASSWORD_REQUIRED.path
  };

  return cachedTables;
};

const ID_SEGMENT =
  /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\/[0-9a-f]{32}|\/\d+/gi;

/** Turns a concrete URL into the route pattern used by the allowlists (`/x/123` → `/x/:id`). */
export const normalizeRoutePath = (pathname: string): string =>
  pathname.split(/[?#]/)[0].replace(ID_SEGMENT, '/:id');

const matchesDynamicRoute = (pattern: string, path: string): boolean => {
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = path.split('/').filter(Boolean);
  if (patternSegments.length !== pathSegments.length) return false;
  return patternSegments.every(
    (segment, i) => segment.startsWith(':') || segment === pathSegments[i]
  );
};

const matchesRoutePatternList = (patterns: string[], path: string): boolean =>
  patterns.some(
    (pattern) => pattern === path || matchesDynamicRoute(pattern, path)
  );

/** Maps a normalized path to its RBAC module (exact key, then pattern match). */
const getModuleForPath = (path: string): string | undefined => {
  const { routeToModule } = getTables();
  if (routeToModule[path]) return routeToModule[path];
  for (const [pattern, mod] of Object.entries(routeToModule)) {
    if (matchesDynamicRoute(pattern, path)) return mod;
  }
  return undefined;
};

const isPermissionAllowed = (
  path: string,
  permissions: PermissionsMap | null | undefined
): boolean => {
  // Deny while permissions haven't loaded — prevents brief "everything allowed" flash
  if (!permissions) return false;
  const mod = getModuleForPath(path);
  if (!mod) return true;
  return permissions[mod]?.canView ?? false;
};

export const getFirstAccessibleRoute = (
  permissions: PermissionsMap | null | undefined
): string | null => {
  if (!permissions) return null;

  const { adminRoutesPriority, routeToModule } = getTables();
  for (const route of adminRoutesPriority) {
    const mod = routeToModule[route];
    if (mod && permissions[mod]?.canView) {
      return route;
    }
  }

  return null;
};

/**
 * Whether the route belongs to the app this role uses at all, ignoring per-module RBAC.
 * This is the boundary that keeps a DSP out of `/admin/*` and vice versa.
 */
export const isRouteAllowedForRole = (
  path: string,
  userRole: string | undefined
): boolean => {
  const tables = getTables();

  if (
    path === tables.noAccessPath ||
    path === tables.changePasswordRequiredPath
  ) {
    return true;
  }

  // Short client URLs only redirect; the destination is checked again by the guard.
  if (matchesRoutePatternList(tables.redirectAliasRoutes, path)) {
    return true;
  }

  if (
    matchesRoutePatternList([...tables.reviewerOnlyRoutes], path) &&
    !isReviewQueueReviewerRole(userRole)
  ) {
    return false;
  }

  // SuperAdmin has access to all admin routes except assignee-only surfaces
  if (userRole === USER_ROLE.SUPERADMIN) {
    return !tables.superadminExcludedRoutes.has(path);
  }

  // Family portal routes + RBAC-granted admin modules (canView enforced separately).
  // Responsible Party uses this same allowlist.
  if (isFamilyPortalRole(userRole)) {
    const familyStatic = tables.staticRoutesByRole[USER_ROLE.FAMILY] ?? [];
    if (matchesRoutePatternList(familyStatic, path)) return true;

    const familyDynamic = tables.dynamicRoutesByRole[USER_ROLE.FAMILY] ?? [];
    if (familyDynamic.some((pattern) => matchesDynamicRoute(pattern, path))) {
      return true;
    }

    // RBAC-granted admin modules (edit/create URLs normalize ids to `:id`)
    if (getModuleForPath(path)) return true;

    const adminDynamic = tables.dynamicRoutesByRole[USER_ROLE.ADMIN] ?? [];
    if (adminDynamic.some((pattern) => matchesDynamicRoute(pattern, path))) {
      return true;
    }

    return false;
  }

  // Custom roles use the same route allowlist as ADMIN; RBAC canView still applies elsewhere.
  const effectiveRole = effectiveAdminPortalRoleSlug(userRole);

  const inStaticList = matchesRoutePatternList(
    tables.staticRoutesByRole[effectiveRole] ?? [],
    path
  );
  const inDynamicList = matchesRoutePatternList(
    tables.dynamicRoutesByRole[effectiveRole] ?? [],
    path
  );

  if (!inStaticList && !inDynamicList) {
    return false;
  }

  if (
    tables.systemOnlyRoutes.has(path) &&
    !SYSTEM_ROLE_SLUGS.includes(userRole ?? '')
  ) {
    return false;
  }

  return true;
};

/** Role allowlist plus the admin portal's per-module RBAC check. */
export const isRouteAccessibleForUser = (
  path: string,
  userRole: string | undefined,
  permissions: PermissionsMap | null | undefined
): boolean => {
  if (!isRouteAllowedForRole(path, userRole)) return false;

  if (
    userRole !== USER_ROLE.SUPERADMIN &&
    (effectiveAdminPortalRoleSlug(userRole) === USER_ROLE.ADMIN ||
      isFamilyPortalRole(userRole))
  ) {
    return isPermissionAllowed(path, permissions);
  }

  return true;
};

/**
 * Landing route for a user, guaranteed to be one they can actually open. Admin portal
 * roles fall back to their first permitted module; everyone else uses their app's home.
 * Returning an inaccessible route here would make the route guard bounce forever.
 */
export const getDefaultRouteForUser = (
  userRole: string | undefined,
  permissions: PermissionsMap | null | undefined
): string => {
  const tables = getTables();

  if (isFamilyPortalRole(userRole)) {
    const familyHome = getDefaultRouteByRole(USER_ROLE.FAMILY);
    if (isRouteAccessibleForUser(familyHome, userRole, permissions)) {
      return familyHome;
    }

    const adminRoute = getFirstAccessibleRoute(permissions);
    if (
      adminRoute &&
      isRouteAccessibleForUser(adminRoute, userRole, permissions)
    ) {
      return adminRoute;
    }

    return tables.noAccessPath;
  }

  const isAdminPortalRbac =
    userRole !== USER_ROLE.SUPERADMIN &&
    effectiveAdminPortalRoleSlug(userRole) === USER_ROLE.ADMIN;

  const candidate = isAdminPortalRbac
    ? getFirstAccessibleRoute(permissions)
    : getDefaultRouteByRole(userRole ?? '');

  if (candidate && isRouteAccessibleForUser(candidate, userRole, permissions)) {
    return candidate;
  }

  return getTables().noAccessPath;
};
