import { useMemo } from 'react';

import {
  flattenSidebarMenuItems,
  getMenuItemByRole
} from '@config/sidebarConfig';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';

export const useAdminQuickActionItems = () => {
  const user = useSelector(currentUser);

  return useMemo(() => {
    const all = flattenSidebarMenuItems(
      getMenuItemByRole(user.role?.slug?.toUpperCase() || '', user.permissions)
    );
    return all.filter((item) => item.labelKey !== 'dashboard');
  }, [user.permissions, user.role]);
};
