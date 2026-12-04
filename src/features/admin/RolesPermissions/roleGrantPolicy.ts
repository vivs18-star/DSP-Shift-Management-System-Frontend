import type { ModulePermissions, PermissionsMap } from '@redux/ducks/user';

import type { PermissionAction } from './rolePermissionTooltips';

/** UI permission map (module → action flags); same shape as RolesPermissions state. */
export type PermissionState = Record<
  string,
  Record<string, boolean> | undefined
>;

function toModulePermissions(
  module: Record<string, boolean> | ModulePermissions | undefined
): ModulePermissions {
  return {
    canView: module?.canView ?? false,
    canCreate: module?.canCreate ?? false,
    canEdit: module?.canEdit ?? false,
    canDelete: module?.canDelete ?? false
  };
}
import { hasAnyNestedPermission } from './rolePermissionTooltips';

export function canActorGrantPermission(
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean,
  module: string,
  action: PermissionAction
): boolean {
  if (isSuperAdmin) return true;
  return !!actorPermissions?.[module]?.[action];
}

export function canActorGrantAnyOnModule(
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean,
  module: string
): boolean {
  if (isSuperAdmin) return true;
  const modulePerms = actorPermissions?.[module];
  return hasAnyNestedPermission(modulePerms);
}

/** Actor may change a permission flag only if their role includes that same flag on the module. */
export function canActorModifyPermission(
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean,
  module: string,
  action: PermissionAction
): boolean {
  return canActorGrantPermission(
    actorPermissions,
    isSuperAdmin,
    module,
    action
  );
}

export function canActorTogglePermission(
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean,
  module: string,
  action: PermissionAction
): boolean {
  return canActorModifyPermission(
    actorPermissions,
    isSuperAdmin,
    module,
    action
  );
}

export function canActorToggleModuleAccess(
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean,
  module: string
): boolean {
  return canActorGrantAnyOnModule(
    actorPermissions,
    isSuperAdmin,
    module
  );
}

/** Clamp permission payload so admins cannot grant rights they lack (defense in depth). */
export function clampPermissionsForActor(
  modules: readonly string[],
  desired: PermissionState,
  original: PermissionState,
  actorPermissions: PermissionsMap | null | undefined,
  isSuperAdmin: boolean
): Record<string, ModulePermissions> {
  const result: Record<string, ModulePermissions> = {};

  for (const moduleKey of modules) {
    const clamped = toModulePermissions(desired[moduleKey]);
    const originalModule = toModulePermissions(original[moduleKey]);

    if (!isSuperAdmin) {
      for (const action of [
        'canView',
        'canCreate',
        'canEdit',
        'canDelete'
      ] as const) {
        const wants = clamped[action];
        const had = originalModule[action];
        if (
          wants !== had &&
          !canActorGrantPermission(actorPermissions, false, moduleKey, action)
        ) {
          clamped[action] = had;
        }
      }
    }

    result[moduleKey] = clamped;
  }

  return result;
}
