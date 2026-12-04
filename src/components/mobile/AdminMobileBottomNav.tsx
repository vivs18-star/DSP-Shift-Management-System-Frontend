import { useState } from 'react';

import { getMenuItemByRole } from '@config/sidebarConfig';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Link, matchPath, useLocation } from 'react-router-dom';

import { translateSidebarLabel } from '@/i18n/sidebarLabels';

import { splitAdminMobileNavItems } from './adminMobileNavItems';
import AdminMoreSheet from './AdminMoreSheet';

const isPathActive = (
  path: string | undefined,
  activePaths: string[] | undefined,
  pathname: string
) =>
  Boolean(
    path &&
    (matchPath(path, pathname) ||
      activePaths?.some((activePath) => matchPath(activePath, pathname)))
  );

const AdminMobileBottomNav = () => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const location = useLocation();
  const { t } = useTranslation('sidebar');
  const user = useAppSelector(currentUser);
  const { primaryItems, moreItems } = splitAdminMobileNavItems(
    getMenuItemByRole(user?.role?.slug?.toUpperCase() || '', user?.permissions)
  );
  const isMoreActive = moreItems.some(
    (item) =>
      isPathActive(item.path, item.activePaths, location.pathname) ||
      item.children?.some((child) =>
        isPathActive(child.path, child.activePaths, location.pathname)
      )
  );

  return (
    <>
      <nav
        aria-label="Admin navigation"
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-grey200 bg-white px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:hidden dark:border-base200 dark:bg-base400"
      >
        {Array.from({ length: 4 }, (_, index) => primaryItems[index]).map(
          (item, index) => {
            if (!item?.path) {
              return <div key={`empty-slot-${index}`} aria-hidden="true" />;
            }

            const label = translateSidebarLabel(t, item.labelKey);
            const isActive = isPathActive(
              item.path,
              item.activePaths,
              location.pathname
            );

            return (
              <Link
                key={item.path}
                to={item.path}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                className={clsx(
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1',
                  'transition-all duration-200 ease-out motion-reduce:transition-none',
                  isActive
                    ? 'text-dsp-link dark:text-dsp-link'
                    : 'text-grey500 hover:bg-grey100 dark:text-grey300 dark:hover:bg-base300'
                )}
              >
                <Icon
                  name={item.icon}
                  strokeWidth="2"
                  className="icon-wrapper size-8 shrink-0 stroke-current [color:inherit]"
                />
                <span className="max-w-full truncate text-center text-[10px] leading-tight font-medium">
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className={clsx(
                    'h-0.5 w-4 rounded-full',
                    isActive ? 'bg-dsp-cta dark:bg-dsp-link' : 'bg-transparent'
                  )}
                />
              </Link>
            );
          }
        )}
        <button
          type="button"
          aria-label={t('more', { defaultValue: 'More' })}
          aria-expanded={isMoreOpen}
          onClick={() => setIsMoreOpen(true)}
          className={clsx(
            'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1',
            'transition-all duration-200 ease-out motion-reduce:transition-none',
            isMoreActive || isMoreOpen
              ? 'text-dsp-link dark:text-dsp-link'
              : 'text-grey500 hover:bg-grey100 dark:text-grey300 dark:hover:bg-base300'
          )}
        >
          <Icon
            name="threedots"
            strokeWidth="2"
            className="icon-wrapper size-8 shrink-0 stroke-current [color:inherit]"
          />
          <span className="max-w-full truncate text-center text-[10px] leading-tight font-medium">
            {t('more', { defaultValue: 'More' })}
          </span>
          <span
            aria-hidden="true"
            className={clsx(
              'h-0.5 w-4 rounded-full',
              isMoreActive || isMoreOpen
                ? 'bg-dsp-cta dark:bg-dsp-link'
                : 'bg-transparent'
            )}
          />
        </button>
      </nav>
      <AdminMoreSheet
        items={moreItems}
        isOpen={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
      />
    </>
  );
};

export default AdminMobileBottomNav;
