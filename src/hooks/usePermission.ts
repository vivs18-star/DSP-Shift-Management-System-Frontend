import { USER_ROLE } from '@api/types/user.dto';
import { currentUser, type ModulePermissions } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

const FULL_ACCESS: ModulePermissions = {
  canView: true,
  canCreate: true,
  canEdit: true,
  canDelete: true
};

const NO_ACCESS: ModulePermissions = {
  canView: false,
  canCreate: false,
  canEdit: false,
  canDelete: false
};

/**
 * Hook to check the current user's permissions for a given module.
 * SuperAdmin always gets full access.
 * Returns { canView, canCreate, canEdit, canDelete }
 */
export const usePermission = (module: string): ModulePermissions => {
  const user = useAppSelector(currentUser);

  // SuperAdmin always has full access
  if (user.role?.slug === USER_ROLE.SUPERADMIN) {
    return FULL_ACCESS;
  }

  // Look up permissions from the Redux store (system + custom roles)
  const permissions = user.permissions;
  if (!permissions || !permissions[module]) {
    return NO_ACCESS;
  }

  return permissions[module];
};

export default usePermission;
