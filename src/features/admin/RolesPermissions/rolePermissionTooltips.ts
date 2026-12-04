/** Nested CRUD actions — gated by the Access master checkbox in the UI. */
export const PERMISSION_ACTIONS = [
  'canView',
  'canCreate',
  'canEdit',
  'canDelete'
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const ACCESS_ACTION = 'canAccess' as const;

export type TablePermissionAction = typeof ACCESS_ACTION | PermissionAction;

export function hasAnyNestedPermission(modulePerms?: {
  canView?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}): boolean {
  if (!modulePerms) return false;
  return (
    !!modulePerms.canView ||
    !!modulePerms.canCreate ||
    !!modulePerms.canEdit ||
    !!modulePerms.canDelete
  );
}

const MODULES_WITH_CUSTOM_ACTION_LABELS = new Set([
  'CLIENT_HOURS',
  'AUDIT_LOGS',
  'DASHBOARD',
  'FORMS',
  'FORM_BUILDER',
  'BILLING',
  'ACTION_CENTER',
  'AI_ASSIST',
  'AI_ANALYTICS',
  'SUPPORT_TICKETS',
  'CERTIFICATIONS_LICENSES',
  'CONTINUING_EDUCATION'
]);

const NOT_APPLICABLE_ACTIONS = new Set([
  'AUDIT_LOGS.canCreate',
  'AUDIT_LOGS.canEdit',
  'AUDIT_LOGS.canDelete',
  'DASHBOARD.canCreate',
  'DASHBOARD.canEdit',
  'DASHBOARD.canDelete',
  'FORMS.canDelete',
  'BILLING.canDelete',
  'ACTION_CENTER.canCreate',
  'ACTION_CENTER.canDelete',
  'AI_ASSIST.canCreate',
  'AI_ASSIST.canDelete',
  'AI_ANALYTICS.canCreate',
  'AI_ANALYTICS.canEdit',
  'AI_ANALYTICS.canDelete',
  'SUPPORT_TICKETS.canDelete'
]);

export function getActionLabelKey(
  moduleKey: string,
  action: PermissionAction
): string {
  return MODULES_WITH_CUSTOM_ACTION_LABELS.has(moduleKey)
    ? `permissionTooltips.labels.${moduleKey}.${action}`
    : `actions.${action}`;
}

export function getActionDescriptionKey(
  moduleKey: string,
  action: PermissionAction
): string {
  if (NOT_APPLICABLE_ACTIONS.has(`${moduleKey}.${action}`)) {
    return 'permissionTooltips.descriptions.notApplicable';
  }
  return `permissionTooltips.descriptions.${action}`;
}
