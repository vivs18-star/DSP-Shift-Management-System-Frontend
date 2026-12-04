import { SidebarMenuItem, toSidebarNavEntries } from '@config/sidebarConfig';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Link, matchPath, useLocation } from 'react-router-dom';

import {
  translateSidebarLabel,
  translateSidebarSection
} from '@/i18n/sidebarLabels';

interface AdminMoreSheetProps {
  items: SidebarMenuItem[];
  isOpen: boolean;
  onClose: () => void;
}

const isPathActive = (
  path: string,
  activePaths: string[] | undefined,
  pathname: string
) =>
  Boolean(
    matchPath(path, pathname) ||
    activePaths?.some((activePath) => matchPath(activePath, pathname))
  );

const AdminMoreSheet = ({ items, isOpen, onClose }: AdminMoreSheetProps) => {
  const location = useLocation();
  const { t } = useTranslation('sidebar');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] md:hidden" role="presentation">
      <button
        type="button"
        aria-label="Close more navigation"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <section
        aria-label="More navigation"
        className="absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-2xl bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.16)] dark:bg-base400"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-grey300 dark:bg-grey500" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-grey900 dark:text-white">
            More
          </h2>
          <button
            type="button"
            aria-label="Close more navigation"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-lg text-grey600 hover:bg-grey100 dark:text-grey200 dark:hover:bg-base300"
          >
            <Icon name="close" className="size-5 [color:inherit]" />
          </button>
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {toSidebarNavEntries(items).flatMap((entry) => {
            if (entry.type === 'section') {
              return [
                <li
                  key={`section-${entry.sectionKey}`}
                  className="col-span-2 px-1 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-grey500 first:pt-0 dark:text-grey300"
                >
                  {translateSidebarSection(t, entry.sectionKey)}
                </li>
              ];
            }

            const item = entry.item;
            const navigableItems = item.children?.length
              ? item.children
              : [item];

            return navigableItems
              .filter((navItem): navItem is typeof navItem & { path: string } =>
                Boolean(navItem.path)
              )
              .map((navItem) => {
                const label = translateSidebarLabel(t, navItem.labelKey);
                const isActive = isPathActive(
                  navItem.path,
                  navItem.activePaths,
                  location.pathname
                );

                return (
                  <li key={navItem.path}>
                    <Link
                      to={navItem.path}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={onClose}
                      className={clsx(
                        'flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center text-sm font-medium',
                        'transition-all duration-200 ease-out motion-reduce:transition-none',
                        isActive
                          ? 'border-dsp-cta/50 bg-dsp-hub-accent-surface text-dsp-link dark:border-dsp-cta/60'
                          : 'border-grey200 text-grey500 hover:border-dsp-cta/40 hover:bg-grey100 dark:border-base200 dark:text-grey100 dark:hover:bg-base300'
                      )}
                    >
                      <Icon
                        name={navItem.icon}
                        strokeWidth="2"
                        className="size-6 [color:inherit]"
                      />
                      <span>{label}</span>
                    </Link>
                  </li>
                );
              });
          })}
        </ul>
      </section>
    </div>
  );
};

export default AdminMoreSheet;
