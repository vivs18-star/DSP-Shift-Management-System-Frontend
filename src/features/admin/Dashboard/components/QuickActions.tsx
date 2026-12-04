import { useMemo } from 'react';

import { useGetDashboardLayout } from '@api/dashboard';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  translateSidebarSection,
  translateSidebarShortLabel
} from '@/i18n/sidebarLabels';

import { useDashboardCustomizeOptional } from '../context/DashboardCustomizeContext';
import { useAdminQuickActionItems } from '../hooks/useAdminQuickActionItems';
import { buildQuickActionDisplayGroups } from '../utils/quickActionGroups';

const QuickActions = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const { t: tSidebar } = useTranslation('sidebar');
  const customize = useDashboardCustomizeOptional();
  const isCustomizeMode = customize?.isCustomizeMode ?? false;
  const { data: layoutData } = useGetDashboardLayout(!isCustomizeMode);
  const items = useAdminQuickActionItems();

  const disabledPaths = useMemo(() => {
    const allowedPaths = new Set(items.map((item) => item.path));
    const paths = isCustomizeMode
      ? (customize?.draftDisabledQuickActionPaths ?? [])
      : (layoutData?.disabledQuickActionPaths ?? []);
    return new Set(paths.filter((path) => allowedPaths.has(path)));
  }, [
    customize?.draftDisabledQuickActionPaths,
    isCustomizeMode,
    items,
    layoutData?.disabledQuickActionPaths
  ]);

  const visibleItems = useMemo(() => {
    if (isCustomizeMode) return items;
    return items.filter((item) => !disabledPaths.has(item.path));
  }, [disabledPaths, isCustomizeMode, items]);

  const displayItems = isCustomizeMode ? items : visibleItems;

  const sectionGroups = useMemo(
    () =>
      buildQuickActionDisplayGroups(
        displayItems,
        layoutData?.quickActionGroups,
        (item) => translateSidebarShortLabel(tSidebar, item.labelKey)
      ),
    [displayItems, layoutData?.quickActionGroups, tSidebar]
  );

  const handleActionClick = (path: string) => {
    if (isCustomizeMode && customize) {
      customize.requestQuickActionToggle(
        path,
        disabledPaths.has(path) ? 'enable' : 'disable'
      );
      return;
    }

    navigate(path);
  };

  if (!items.length) return null;
  if (!displayItems.length) return null;

  const renderAction = (item: (typeof displayItems)[number]) => {
    const isDisabled = disabledPaths.has(item.path);

    return (
      <Button
        key={item.path}
        variant="none"
        type="button"
        onClick={() => handleActionClick(item.path)}
        onPointerDown={(event) => event.stopPropagation()}
        parentClassName="w-full h-full"
        className={clsx(
          'flex! h-full min-h-[52px] w-full items-center! justify-start! gap-2.5! p-2.5! bg-muted border border-border rounded-lg! hover:bg-accent/30 dark:hover:bg-accent/40 transition-colors text-left',
          isCustomizeMode && isDisabled && 'opacity-20 hover:opacity-30'
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
          <Icon
            name={item.icon}
            className="icon-wrapper h-4 w-4 text-primary-foreground"
          />
        </div>
        <span className="min-w-0 flex-1 text-left text-xs font-medium leading-snug text-foreground line-clamp-2">
          {translateSidebarShortLabel(tSidebar, item.labelKey)}
        </span>
      </Button>
    );
  };

  return (
    <div
      className={clsx(
        'bg-card border border-border rounded-lg p-4',
        isCustomizeMode && 'pointer-events-auto relative z-[1]'
      )}
    >
      <h3 className="text-base text-foreground mb-3">{t('quickActions')}</h3>
      <div className="flex flex-col gap-4">
        {sectionGroups.map((group, groupIndex) => (
          <div key={group.key} data-testid="quick-action-section">
            <p
              className={clsx(
                'mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground',
                groupIndex > 0 && 'pt-1'
              )}
            >
              {group.sectionKey
                ? translateSidebarSection(tSidebar, group.sectionKey)
                : group.label}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {group.items.map((item) => renderAction(item))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
