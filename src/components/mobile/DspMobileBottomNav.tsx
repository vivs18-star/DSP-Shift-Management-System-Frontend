import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import {
  flattenSidebarMenuItems,
  getMenuItemByRole
} from '@config/sidebarConfig';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Link, matchPath, useLocation } from 'react-router-dom';

import { translateSidebarLabel } from '@/i18n/sidebarLabels';

import {
  FULL_THUMB,
  getHorizontalScrollThumbMetrics,
  type ScrollThumbMetrics
} from './dspMobileBottomNavScroll';

/** How many nav items fit in the viewport before horizontal scroll. */
const VISIBLE_NAV_SLOTS = 5;

const DspMobileBottomNav = () => {
  const location = useLocation();
  const { t } = useTranslation('sidebar');
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<ScrollThumbMetrics>(FULL_THUMB);
  const dspMobileNavItems = useMemo(
    () => flattenSidebarMenuItems(getMenuItemByRole(USER_ROLE.DSP)),
    []
  );

  const updateThumb = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setThumb(
      getHorizontalScrollThumbMetrics(
        el.scrollWidth,
        el.clientWidth,
        el.scrollLeft
      )
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    updateThumb();
    el.addEventListener('scroll', updateThumb, { passive: true });
    const observer = new ResizeObserver(updateThumb);
    observer.observe(el);

    return () => {
      el.removeEventListener('scroll', updateThumb);
      observer.disconnect();
    };
  }, [updateThumb, dspMobileNavItems.length]);

  return (
    <nav
      aria-label="DSP navigation"
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col border-t border-grey200 bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:hidden dark:border-base200 dark:bg-base400"
    >
      <div
        ref={scrollerRef}
        className="flex overflow-x-auto overflow-y-hidden overscroll-x-contain pt-3 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [-webkit-overflow-scrolling:touch]"
      >
        {dspMobileNavItems.map((item) => {
          const isActive = Boolean(matchPath(item.path, location.pathname));
          const label = translateSidebarLabel(t, item.labelKey);

          return (
            <Link
              key={item.path}
              to={item.path}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              style={{ flex: `0 0 calc(100% / ${VISIBLE_NAV_SLOTS})` }}
              className={clsx(
                'box-border flex shrink-0 flex-col items-center px-1',
                'transition-all duration-200 ease-out motion-reduce:transition-none',
                isActive
                  ? 'text-dsp-link dark:text-dsp-link'
                  : 'text-grey500 hover:bg-grey100 dark:text-grey300 dark:hover:bg-base300'
              )}
            >
              {/* Fixed icon rail so 1/2-line labels cannot shift inactive icons */}
              <span className="relative flex h-11 w-full shrink-0 items-end justify-center">
                <span
                  className={clsx(
                    'flex shrink-0 items-center justify-center transition-transform duration-200 ease-out',
                    isActive
                      ? 'size-11 -translate-y-2 rounded-xl bg-dsp-cta text-on-brand shadow-[0_4px_10px_rgba(255,153,102,0.35)] dark:bg-dsp-cta'
                      : 'size-9'
                  )}
                >
                  <Icon
                    name={item.icon}
                    strokeWidth="2"
                    className="icon-wrapper size-9 shrink-0 stroke-current [color:inherit]"
                  />
                </span>
              </span>
              {/* Fixed 2-line label slot keeps every item the same height */}
              <span className="mt-0.5 flex h-7 w-full shrink-0 items-start justify-center text-center text-[10px] leading-tight font-medium">
                {label}
              </span>
              <span
                aria-hidden="true"
                className={clsx(
                  'mt-0.5 h-0.5 w-4 shrink-0 rounded-full',
                  isActive ? 'bg-dsp-cta dark:bg-dsp-link' : 'bg-transparent'
                )}
              />
            </Link>
          );
        })}
      </div>
      {thumb.canScroll ? (
        <div aria-hidden="true" className="shrink-0 px-5 pt-1 pb-1">
          <div className="dsp-bottom-nav-scroll-track relative h-1 w-full overflow-hidden rounded-full bg-grey200 dark:bg-base200">
            <div
              className="absolute inset-y-0 rounded-full bg-grey500 dark:bg-grey300"
              style={{
                width: `${thumb.widthPct}%`,
                left: `${thumb.leftPct}%`
              }}
            />
          </div>
        </div>
      ) : null}
    </nav>
  );
};

export default DspMobileBottomNav;
