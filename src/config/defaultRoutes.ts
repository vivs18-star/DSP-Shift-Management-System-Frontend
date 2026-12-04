import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';

export const getDefaultRouteByRole = (userRole: string): string => {
  switch (userRole) {
    case USER_ROLE.DSP:
      return ROUTES.DSP_MAIN.path;
    case USER_ROLE.CARE_COORDINATOR:
      return ROUTES.SUPERVISOR_DASHBOARD.path;
    case USER_ROLE.ADMIN:
      return ROUTES.ADMIN_DASHBOARD.path;
    case USER_ROLE.SUPERADMIN:
      return ROUTES.ADMIN_DASHBOARD.path;
    case USER_ROLE.FAMILY:
    case USER_ROLE.RESPONSIBLE_PARTY:
      return ROUTES.FAMILY_SHIFT_NOTES.path;
    default:
      // Custom roles use the admin app; same default landing as ADMIN
      return ROUTES.ADMIN_DASHBOARD.path;
  }
};
