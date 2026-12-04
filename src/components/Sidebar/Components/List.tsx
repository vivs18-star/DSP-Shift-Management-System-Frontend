import { useState } from 'react';

import {
  SidebarMenuItem,
  SidebarSubMenuItem,
  toSidebarNavEntries
} from '@config/sidebarConfig';
import { ROUTES } from '@constant/routesPath';
import ChatUnreadBadge from '@features/admin/ActionCenter/components/ChatUnreadBadge';
import { handleLogout } from '@features/Authentication/utils';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { useUnreadChatCount } from '@hooks/useUnreadChatCount';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, matchPath } from 'react-router-dom';

import {
  translateSidebarLabel,
  translateSidebarSection
} from '@/i18n/sidebarLabels';

export interface SidebarProps {
  parentClassName?: string;
  menuItems: SidebarMenuItem[];
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
}

function isPathActive(
  path: string,
  activePaths: string[] | undefined,
  locationPathname: string
) {
  if (matchPath(path, locationPathname)) return true;
  return (
    activePaths?.some((activePath) =>
      matchPath(activePath, locationPathname)
    ) ?? false
  );
}

function isMenuEntryActive(
  item: Pick<SidebarMenuItem, 'path' | 'activePaths' | 'children'>,
  locationPathname: string
) {
  if (
    item.path &&
    isPathActive(item.path, item.activePaths, locationPathname)
  ) {
    return true;
  }

  return (
    item.children?.some((child) =>
      isPathActive(child.path, child.activePaths, locationPathname)
    ) ?? false
  );
}

const navLinkClassName = ({
  active,
  isSidebarOpen
}: {
  active: boolean;
  isSidebarOpen: boolean;
}) =>
  clsx(
    'group/nav flex items-center rounded-lg font-medium overflow-hidden min-h-[48px]',
    'transition-all duration-200 ease-out motion-reduce:transition-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar',
    isSidebarOpen
      ? 'gap-3 px-4 py-2 min-w-50px'
      : 'justify-center px-2 py-3.5 w-full',
    active
      ? 'bg-sidebar-active text-sidebar-active-foreground shadow-[0_2px_10px_-3px_rgba(196,92,58,0.55)]'
      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
  );

const subNavLinkClassName = (active: boolean) =>
  clsx(
    'flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium',
    'transition-all duration-200 ease-out motion-reduce:transition-none',
    active
      ? 'bg-sidebar-active text-sidebar-active-foreground'
      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
  );

const SidebarSubMenuLinks = ({
  id,
  subMenuItems,
  parentLabelKey,
  isSidebarOpen,
  onNavigate
}: {
  id?: string;
  subMenuItems: SidebarSubMenuItem[];
  parentLabelKey: string;
  isSidebarOpen: boolean;
  onNavigate: () => void;
}) => {
  const location = useLocation();
  const { t } = useTranslation('sidebar');
  const parentLabel = translateSidebarLabel(t, parentLabelKey);

  return (
    <ul
      id={id}
      className={clsx(
        'flex flex-col gap-1',
        isSidebarOpen ? 'mt-1 ml-4 mr-2' : 'py-1'
      )}
      aria-label={`${parentLabel} submenu`}
    >
      {subMenuItems.map((child) => {
        const active = isPathActive(
          child.path,
          child.activePaths,
          location.pathname
        );
        return (
          <li key={child.path}>
            <Link
              to={child.path}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={subNavLinkClassName(active)}
            >
              <div className="w-5 h-5 shrink-0" aria-hidden="true">
                <Icon
                  name={child.icon}
                  className="icon-wrapper w-5 h-5 [color:inherit]"
                />
              </div>
              <span
                className={clsx(
                  'leading-5',
                  isSidebarOpen
                    ? 'whitespace-normal break-words'
                    : 'whitespace-nowrap'
                )}
              >
                {translateSidebarLabel(t, child.labelKey)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

const CHAT_MENU_PATHS = new Set([
  ROUTES.CAREGIVER_MESSAGES.path,
  ROUTES.ADMIN_CHAT.path
]);

const isChatMenuPath = (path?: string) =>
  Boolean(path && CHAT_MENU_PATHS.has(path));

const SidebarMenuEntry = ({
  item,
  isSidebarOpen,
  isSubmenuOpen,
  onToggleSubmenu,
  onNavigate,
  onCollapseSubmenu,
  unreadChatCount
}: {
  item: SidebarMenuItem;
  isSidebarOpen: boolean;
  isSubmenuOpen: boolean;
  onToggleSubmenu: () => void;
  onNavigate: () => void;
  onCollapseSubmenu: () => void;
  unreadChatCount: number;
}) => {
  const location = useLocation();
  const { t } = useTranslation('sidebar');
  const hasChildren = !!item.children?.length;
  const itemLabel = translateSidebarLabel(t, item.labelKey);
  const isActive = isMenuEntryActive(item, location.pathname);
  const isExpanded = isSubmenuOpen;
  const showChatBadge = isChatMenuPath(item.path) && unreadChatCount > 0;

  if (!hasChildren && item.path) {
    const active = isPathActive(
      item.path,
      item.activePaths,
      location.pathname
    );
    return (
      <Link
        to={item.path}
        onClick={() => {
          onCollapseSubmenu();
          onNavigate();
        }}
        aria-current={active ? 'page' : undefined}
        // The text label is hidden when the sidebar is collapsed; keep an
        // accessible name (and a hover tooltip) on the icon-only link.
        aria-label={isSidebarOpen ? undefined : itemLabel}
        title={isSidebarOpen ? undefined : itemLabel}
        data-sidebar-item={item.labelKey}
        className={navLinkClassName({ active, isSidebarOpen })}
      >
        <div className="relative w-6 h-6 shrink-0">
          <Icon
            name={item.icon}
            strokeWidth="2"
            className="icon-wrapper w-6 h-6 stroke-current [color:inherit] transition-transform duration-200 ease-out group-hover/nav:scale-110 motion-reduce:transition-none motion-reduce:group-hover/nav:scale-100"
          />
          {showChatBadge && !isSidebarOpen ? (
            <span className="absolute -right-0.5 -top-0.5">
              <ChatUnreadBadge count={unreadChatCount} compact />
            </span>
          ) : null}
        </div>
        {isSidebarOpen && (
          <>
            <span className="transition-all duration-300 ease-in-out whitespace-normal break-words text-base leading-5 flex-1">
              {itemLabel}
            </span>
            {showChatBadge ? <ChatUnreadBadge count={unreadChatCount} /> : null}
          </>
        )}
      </Link>
    );
  }

  const submenuId = `sidebar-submenu-${item.labelKey}`;

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isExpanded) {
          event.stopPropagation();
          onToggleSubmenu();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={isExpanded ? submenuId : undefined}
        aria-label={isSidebarOpen ? undefined : itemLabel}
        title={isSidebarOpen ? undefined : itemLabel}
        onClick={onToggleSubmenu}
        className={clsx(
          navLinkClassName({ active: isActive, isSidebarOpen }),
          'w-full text-left'
        )}
      >
        <div className="w-6 h-6 shrink-0" aria-hidden="true">
          <Icon
            name={item.icon}
            className="icon-wrapper w-6 h-6 [color:inherit]"
          />
        </div>
        {isSidebarOpen && (
          <>
            <span className="transition-all duration-300 ease-in-out whitespace-normal break-words text-base leading-5 flex-1">
              {itemLabel}
            </span>
            <Icon
              name="downarrow"
              className={clsx(
                'sidebar-submenu-chevron icon-wrapper shrink-0 transition-transform duration-200 [color:inherit]',
                isExpanded && 'rotate-180'
              )}
            />
          </>
        )}
      </button>

      {isSidebarOpen && isExpanded && item.children && (
        <SidebarSubMenuLinks
          id={submenuId}
          subMenuItems={item.children}
          parentLabelKey={item.labelKey}
          isSidebarOpen={isSidebarOpen}
          onNavigate={onNavigate}
        />
      )}

      {!isSidebarOpen && isExpanded && item.children && (
        <div className="absolute left-full top-0 z-50 ml-2 min-w-[200px] rounded-lg border border-sidebar-border bg-sidebar py-2 shadow-lg">
          <p
            className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sidebar-foreground/70"
            aria-hidden="true"
          >
            {itemLabel}
          </p>
          <SidebarSubMenuLinks
            id={submenuId}
            subMenuItems={item.children}
            parentLabelKey={item.labelKey}
            isSidebarOpen={isSidebarOpen}
            onNavigate={onNavigate}
          />
        </div>
      )}
    </div>
  );
};

const SidebarList = ({
  menuItems,
  toggleSidebar,
  parentClassName,
  isSidebarOpen
}: SidebarProps) => {
  const { t: tLayout } = useTranslation('layout');
  const { t } = useTranslation('sidebar');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const { isDrawerSidebar } = useResponsiveLayout();
  const unreadChatCount = useUnreadChatCount();

  const collapseSubmenu = () => setOpenSubmenu(null);

  const handleNavigate = () => {
    if (isDrawerSidebar && isSidebarOpen) {
      toggleSidebar();
    }
  };

  return (
    <div
      className={clsx(
        'transition-all duration-300 ease-in-out px-[10px] flex flex-col gap-6 justify-between flex-1 min-h-0',
        parentClassName
      )}
    >
      <nav
        aria-label={t('sidebar:navigationLabel' as never, {
          defaultValue: 'Main navigation'
        })}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ul className="sidebar-nav flex min-h-0 flex-col gap-2 overflow-y-auto flex-1 scroll-disable">
          {toSidebarNavEntries(menuItems).map((entry, index, entries) => {
            if (entry.type === 'section') {
              const label = translateSidebarSection(t, entry.sectionKey);
              const isFirstSection =
                entries.findIndex((row) => row.type === 'section') === index;

              if (!isSidebarOpen) {
                if (isFirstSection) return null;
                return (
                  <li key={`section-${entry.sectionKey}`} aria-hidden="true">
                    <div className="mx-2 my-1 h-px bg-sidebar-border" />
                  </li>
                );
              }

              return (
                <li key={`section-${entry.sectionKey}`}>
                  <p
                    className={clsx(
                      'px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/55',
                      isFirstSection ? 'pb-0.5 pt-1' : 'pb-0.5 pt-4'
                    )}
                  >
                    {label}
                  </p>
                </li>
              );
            }

            const item = entry.item;
            return (
              <li
                key={`${item.sectionKey ?? 'item'}-${item.labelKey}-${item.path ?? 'menu'}`}
                className={clsx(!isSidebarOpen && 'relative')}
              >
                <SidebarMenuEntry
                  item={item}
                  isSidebarOpen={isSidebarOpen}
                  isSubmenuOpen={openSubmenu === item.labelKey}
                  onToggleSubmenu={() =>
                    setOpenSubmenu((current) =>
                      current === item.labelKey ? null : item.labelKey
                    )
                  }
                  onNavigate={handleNavigate}
                  onCollapseSubmenu={collapseSubmenu}
                  unreadChatCount={unreadChatCount}
                />
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex shrink-0 flex-col gap-3 transition-all duration-300 ease-in-out">
        <ul className="sidebar-nav flex flex-col gap-2">
          <li>
            <button
              type="button"
              aria-label={isSidebarOpen ? undefined : tLayout('logout')}
              title={isSidebarOpen ? undefined : tLayout('logout')}
              className={clsx(
                'flex w-full items-center rounded-lg overflow-hidden cursor-pointer min-h-[48px] font-medium text-left',
                'transition-all duration-200 ease-out motion-reduce:transition-none',
                'text-destructive hover:bg-destructive/10',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar',
                isSidebarOpen
                  ? 'px-4 py-2 gap-4'
                  : 'justify-center px-2 py-3.5 w-full'
              )}
              onClick={() => setIsLogoutModalOpen(true)}
            >
              <div className="w-6 h-6 shrink-0" aria-hidden="true">
                <Icon
                  name="logout"
                  strokeWidth="2"
                  className="icon-wrapper w-6 h-6 stroke-current rotate-180"
                />
              </div>
              {isSidebarOpen && (
                <span className="transition-all duration-300 ease-in-out whitespace-normal break-words text-base leading-5 flex-1">
                  {tLayout('logout')}
                </span>
              )}
            </button>
          </li>
        </ul>
      </div>

      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title={tLayout('logOutTitle')}
        parentTitleInnerClassName="flex items-center justify-between"
        titleClassName="text-[18px]! sm:text-[20px]!"
        footer={
          <>
            <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
              <button
                onClick={() => setIsLogoutModalOpen(false)}
                className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-success500`}
              >
                <span className="inline-block">{tLayout('cancel')}</span>
              </button>

              <button
                onClick={() => {
                  handleLogout();
                  setIsLogoutModalOpen(false);
                }}
                className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-error600 text-[#ffffff] font-medium border-[1px] border-error600 rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto`}
              >
                <span className="inline-block">{tLayout('yesLogOut')}</span>
              </button>
            </div>
          </>
        }
        parentTitleClassName="border-b-0 pb-0"
        contentClassName="pt-2.5"
      >
        <p className="text-grey500 text-base text-center py-[30px]">
          {tLayout('logOutConfirm')}
        </p>
      </Modal>
    </div>
  );
};

export default SidebarList;
