import { getHeaderIdentity } from '@api/utils/sessionUserProfile';
import { SidebarMenuItem } from '@config/sidebarConfig';
import { ROUTES } from '@constant/routesPath';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import SidebarList from './List';

const MobileSidebar = ({
  isSidebarOpen,
  toggleSidebar,
  menuItems
}: {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  menuItems: SidebarMenuItem[];
}) => {
  const { t } = useTranslation('layout');
  const user = useAppSelector(currentUser);
  const identity = getHeaderIdentity(user);
  const navigate = useNavigate();
  return (
    <>
      <div
        className={clsx(
          'fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 xl:hidden',
          isSidebarOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        )}
        onClick={toggleSidebar}
      />
      <div
        className={clsx(
          'fixed top-0 left-0 bottom-0 z-50 bg-sidebar text-sidebar-foreground flex flex-col w-full max-w-xs sm:max-w-sm transition-all ease-in-out duration-300',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center gap-3 border-b border-solid border-sidebar-border p-4">
          <Icon
            onClick={toggleSidebar}
            name="close"
            className="icon-wrapper size-6 stroke-current"
          />
          <h6 className="text-[14px] font-semibold leading-7">{t('menu')}</h6>
        </div>
        <SidebarList
          menuItems={menuItems}
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          parentClassName="px-4 py-4"
        />
        <div
          className="relative border-t border-t-sidebar-border bg-sidebar-accent/50 p-4 flex items-center justify-between cursor-pointer hover:bg-sidebar-accent transition-colors"
          onClick={() => {
            toggleSidebar();
            navigate(ROUTES.PROFILE_SETTINGS.path);
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 relative top-[2px] rounded-full bg-sidebar-active flex items-center justify-center">
              <h6 className="text-xs leading-4 text-sidebar-active-foreground font-medium">
                {identity.initials}
              </h6>
            </div>
            <div className="flex flex-col gap-1">
              <h6 className="text-sm font-medium">{identity.name || '—'}</h6>
              <span className="text-xs font-normal leading-3 opacity-70">
                {t('role')}: {identity.role || '—'}
              </span>
            </div>
          </div>
          <Icon
            name="nextarrow"
            className="icon-wrapper size-5 stroke-current"
          />
        </div>
      </div>
    </>
  );
};

export default MobileSidebar;
