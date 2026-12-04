import { useEffect } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import { getMenuItemByRole } from '@config/sidebarConfig';
import { DESKTOP_MIN_WIDTH } from '@constant/breakpoints';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { currentUser, UserState } from '@redux/ducks/user';
import { useSelector } from 'react-redux';

import DefaultSidebar from './Components/DefaultSidebar';
import MobileSidebar from './Components/MobileSidebar';

const Sidebar = ({
  toggleSidebar,
  isSidebarOpen
}: {
  toggleSidebar: () => void;
  isSidebarOpen: boolean;
}) => {
  const user: UserState = useSelector(currentUser);
  const menuItems = getMenuItemByRole(
    user.role?.slug?.toUpperCase() || '',
    user.permissions
  );

  const { isDrawerSidebar, isPhoneLayout } = useResponsiveLayout();
  const hideDspMobileDrawer =
    isPhoneLayout && user.role?.slug === USER_ROLE.DSP;

  // Handle body scroll lock when sidebar is open on mobile
  useEffect(() => {
    if (
      !hideDspMobileDrawer &&
      window.innerWidth < DESKTOP_MIN_WIDTH &&
      isSidebarOpen
    ) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [hideDspMobileDrawer, isSidebarOpen]);

  if (hideDspMobileDrawer) {
    return null;
  }

  if (isDrawerSidebar) {
    return (
      <MobileSidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        menuItems={menuItems}
      />
    );
  } else {
    return (
      <DefaultSidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        menuItems={menuItems}
      />
    );
  }
};

export default Sidebar;
