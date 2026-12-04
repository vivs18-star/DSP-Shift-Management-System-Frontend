import Logo from '@components/Header/Components/Logo';
import { SidebarMenuItem } from '@config/sidebarConfig';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

import SidebarList from './List';

const DefaultSidebar = ({
  isSidebarOpen,
  toggleSidebar,
  menuItems
}: {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  menuItems: SidebarMenuItem[];
}) => {
  return (
    <div
      data-sidebar-state={isSidebarOpen ? 'open' : 'collapsed'}
      className={clsx(
        'sidebar-plateau hidden xl:flex xl:relative top-0 left-0 z-50 transition-all duration-300 ease-in-out py-4 h-full shrink-0 overflow-visible bg-sidebar text-sidebar-foreground border-r border-r-sidebar-border',
        isSidebarOpen ? 'w-270px' : 'w-78px'
      )}
    >
      <div className="flex flex-col gap-6 h-full w-full">
        <div className="relative transition-all duration-300 ease-in-out px-3.5">
          <Logo />
          <div
            onClick={(e) => {
              e.stopPropagation();
              toggleSidebar();
            }}
            className={clsx(
              'z-10 size-[20px] rounded-full flex items-center justify-center cursor-pointer absolute top-[24px] -translate-y-2/4 bg-sidebar border border-sidebar-border text-sidebar-foreground -right-2.5 transition-transform duration-300 shadow-sidebarArrow',
              isSidebarOpen ? 'rotate-90' : '-rotate-90'
            )}
          >
            <Icon
              name="chevronDown"
              strokeWidth="2"
              className="size-full transition-all duration-300 ease-in-out stroke-current"
            />
          </div>
        </div>

        {/* Menu Items */}
        <SidebarList
          menuItems={menuItems}
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
        />
      </div>
    </div>
  );
};

export default DefaultSidebar;
