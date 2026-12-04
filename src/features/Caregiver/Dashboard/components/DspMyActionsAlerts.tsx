import { useMemo, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import {
  flattenInfiniteActionItems,
  useAcknowledgeActionItem,
  useInfiniteActionItems
} from '@features/admin/ActionCenter/api/hooks';
import ActionItemModal from '@features/admin/ActionCenter/components/ActionItemModal';
import { getActionItemTypeLabel } from '@features/admin/ActionCenter/utils/actionItemDisplay';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import { DashboardAlertsSkeleton } from '@lib/Common/Skeleton';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import type { MyChatsPageResponse } from '@/api/chat';
import { formatDate } from '@/helper/dateUtils';
import { useInfiniteMyChats } from '@/hooks/useMyChats';

import { dspDashboardTokens } from '../utils/dashboardTokens';

import DashboardCard from './DashboardCard';

import type {
  ActionItem,
  PaginatedActionItems
} from '@features/admin/ActionCenter/api/types';
import type { InfiniteData } from '@tanstack/react-query';

const DASHBOARD_RECENT_ACTION_LIMIT = 3;

const getRecentActionItems = (actions: ActionItem[], limit: number) =>
  [...actions]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, limit);

const formatFeedDate = (dateStr: string, locale: string) => {
  void locale;
  return formatDate(dateStr);
};

const getAlertIcon = (item: ActionItem): IconNameType => {
  switch (item.alertType) {
    case 'GEO_FENCE_VIOLATION':
      return 'alerttriangle';
    case 'MISSING_CLOCK_OUT':
    case 'LONG_SHIFT_CLOCK_OUT':
    case 'CLOCK_OUT_REMINDER':
      return 'timer';
    default:
      return 'alerttriangle';
  }
};

const getAlertIconClass = (item: ActionItem) => {
  switch (item.alertType) {
    case 'GEO_FENCE_VIOLATION':
      return 'bg-destructive/15 text-destructive stroke-destructive';
    case 'MISSING_CLOCK_OUT':
    case 'LONG_SHIFT_CLOCK_OUT':
    case 'CLOCK_OUT_REMINDER':
      return 'bg-warning/20 text-warning stroke-warning';
    default:
      return 'bg-warning/20 text-warning stroke-warning';
  }
};

const getPersonName = (item: ActionItem) => {
  if (item.client) {
    return `${item.client.firstName} ${item.client.lastName}`.trim();
  }
  if (item.dsp) {
    return `${item.dsp.firstName} ${item.dsp.lastName}`.trim();
  }
  return '';
};

const DspMyActionsAlerts = () => {
  const { t, i18n } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { isMobileLayout } = useResponsiveLayout();
  const user = useAppSelector((state) => state.user);
  const userId = user.id;

  const { data: actionPagesData, isLoading: isActionsLoading } =
    useInfiniteActionItems(
      userId
        ? {
            dspId: userId,
            sortColumn: 'createdAt',
            sortOrder: 'desc'
          }
        : {},
      {
        enabled: Boolean(userId),
        pageSize: DASHBOARD_RECENT_ACTION_LIMIT
      }
    );

  const { data: chatPagesData, isLoading: isChatsLoading } = useInfiniteMyChats(
    {
      enabled: Boolean(userId),
      pageSize: 1
    }
  );

  const actionPages = actionPagesData as
    | InfiniteData<PaginatedActionItems>
    | undefined;
  const chatPages = chatPagesData as
    | InfiniteData<MyChatsPageResponse>
    | undefined;

  const actions = useMemo(
    () => flattenInfiniteActionItems(actionPages?.pages),
    [actionPages?.pages]
  );
  const recentActions = useMemo(
    () => getRecentActionItems(actions, DASHBOARD_RECENT_ACTION_LIMIT),
    [actions]
  );

  const alertCount = actionPages?.pages?.[0]?.total ?? actions.length;
  const messageCount = chatPages?.pages?.[0]?.meta?.total ?? 0;

  const [selectedItem, setSelectedItem] = useState<ActionItem | null>(null);
  const { mutate: acknowledge, isPending: isAcknowledging } =
    useAcknowledgeActionItem();

  const isLoading = isActionsLoading || isChatsLoading;

  const getPriorityLabel = (action: ActionItem) =>
    action.priority === 'HIGH'
      ? t('dashboard.priority.high')
      : t('dashboard.priority.pending');

  const handleCardClick = (action: ActionItem) => {
    setSelectedItem(action);
  };

  return (
    <>
      <DashboardCard className="p-0 overflow-hidden">
        <div
          className={clsx(
            'flex flex-wrap items-center justify-between mb-[16px]',
            isMobileLayout ? '' : ''
          )}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3
              // className={clsx(
              //   'font-medium text-foreground',
              //   isMobileLayout ? 'text-base font-semibold' : 'text-xl'
              // )}
              className="text-[18px] font-semibold text-foreground dark:text-[#ffffff]"
            >
              {t('dashboard.myActions')}
            </h3>
            <span
              // className={clsx(
              //   'text-muted-foreground',
              //   isMobileLayout ? 'text-[10px] text-foreground/80' : 'text-sm'
              // )}
              className="text-[12px] text-foreground dark:text-[#ffffff]"
            >
              <>
                <span className="inline-flex items-center gap-1">
                  <span
                    aria-hidden
                    className="inline-block shrink-0 h-1 w-1 rounded-full bg-card dark:bg-[#ffffff]"
                  />
                  {t('dashboard.alert', { count: alertCount })}
                </span>
                <span className="inline-flex items-center gap-1 ml-2">
                  <span
                    aria-hidden
                    className="inline-block shrink-0 h-1 w-1 rounded-full bg-card dark:bg-[#ffffff]"
                  />
                  {t('dashboard.message', { count: messageCount })}
                </span>
              </>
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate(ROUTES.CAREGIVER_ACTION_CENTER.path)}
            // className={clsx(
            //   'cursor-pointer font-medium text-dsp-link hover:underline shrink-0',
            //   isMobileLayout
            //     ? 'text-xs text-foreground inline-flex items-center'
            //     : 'text-sm inline-flex items-center gap-1'
            // )}
            className="inline-flex items-center gap-1 text-[12px] text-foreground hover:underline dark:text-[#ffffff]"
          >
            {t('dashboard.viewAll')}
            {!isMobileLayout && (
              <Icon
                name="nextarrow"
                className="icon-wrapper w-3.5 h-3.5 stroke-grey500"
              />
            )}
          </button>
        </div>

        {isLoading ? (
          <DashboardAlertsSkeleton count={isMobileLayout ? 2 : 3} />
        ) : recentActions.length === 0 ? (
          <div className="p-8 text-center">
            <Icon
              name="validcheck"
              className="icon-wrapper w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50"
            />
            <p className="text-sm text-muted-foreground">
              {t('dashboard.noActionsYet')}
            </p>
          </div>
        ) : (
          <div
            // className={clsx(
            //   isMobileLayout
            //     ? 'flex flex-col gap-4 p-4'
            //     : 'grid grid-cols-1 md:grid-cols-3 gap-4 p-5'
            // )}
            className="md:grid md:grid-cols-2 md:gap-[10px] xl:md:grid-cols-3"
          >
            {recentActions.map((action) => {
              const typeLabel = getActionItemTypeLabel(action);
              const priorityLabel = getPriorityLabel(action);
              const person = getPersonName(action);

              if (isMobileLayout) {
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => handleCardClick(action)}
                    className="flex items-center gap-[10px] w-full border border-mediumDarkBorder rounded-[12px] p-[14px] mb-[15px] last:mb-0 md:mb-0 dark:bg-base500 dark:border-border"
                  >
                    <div
                      className={clsx(
                        'flex shrink-0 items-center justify-center',
                        dspDashboardTokens.iconAlertBox,
                        getAlertIconClass(action)
                      )}
                    >
                      <Icon
                        name={getAlertIcon(action)}
                        className={clsx(
                          'icon-wrapper size-full',
                          dspDashboardTokens.iconAlert
                        )}
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <p className="text-[14px] font-bold text-foreground dark:text-[#ffffff]">
                          {typeLabel}
                        </p>
                        {/* <span
                          className={clsx(
                            'inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium shrink-0',
                            priorityClass
                          )}
                        >
                          {priorityLabel}
                        </span> */}
                        <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand500 dark:text-dsp-link">
                          {priorityLabel}
                        </span>
                      </div>
                      <p className="text-[12px] text-foreground line-clamp-2 dark:text-[#ffffff]">
                        {action.details || action.title}
                      </p>
                      <div className="flex items-center gap-[10px] text-[12px] font-medium text-foreground mt-[7px] dark:text-[#ffffff]">
                        <div className="inline-flex items-center">
                          <Icon
                            name="userRound"
                            className="icon-wrapper size-[16px] mr-[4px] stroke-foreground dark:stroke-[#ffffff]"
                          />
                          <span className="inline-block truncate">
                            {person || '—'}
                          </span>
                        </div>
                        <div className="inline-flex items-center shrink-0">
                          <Icon
                            name="calendaroutline"
                            className="icon-wrapper size-[16px] mr-[4px] stroke-foreground dark:stroke-[#ffffff]"
                          />
                          <span className="inline-block truncate">
                            {formatFeedDate(action.createdAt, i18n.language)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handleCardClick(action)}
                  className="flex items-center gap-[10px] w-full border border-mediumDarkBorder rounded-[12px] p-[14px] mb-[15px] last:mb-0 md:mb-0 dark:border-transparent dark:bg-base500"
                >
                  <div
                    className={clsx(
                      'flex shrink-0 items-center justify-center',
                      dspDashboardTokens.iconAlertBox,
                      getAlertIconClass(action)
                    )}
                  >
                    <Icon
                      name={getAlertIcon(action)}
                      strokeWidth="2"
                      className={clsx(
                        'icon-wrapper size-full',
                        dspDashboardTokens.iconAlert
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="text-[14px] font-bold text-foreground dark:text-[#ffffff]">
                        {typeLabel}
                      </p>
                      <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand500 dark:text-dsp-link">
                        {priorityLabel}
                      </span>
                    </div>
                    <p className="text-[12px] text-foreground line-clamp-2 dark:text-[#ffffff]">
                      {action.details || action.title}
                    </p>
                    <div className="flex items-center gap-[10px] text-[12px] font-medium text-foreground mt-[7px] dark:text-[#ffffff]">
                      <div className="inline-flex items-center">
                        <Icon
                          name="userRound"
                          className="icon-wrapper size-[16px] mr-[4px] stroke-foreground dark:stroke-[#ffffff]"
                        />
                        <span className="inline-block truncate">
                          {person || '—'}
                        </span>
                      </div>
                      <div className="inline-flex items-center shrink-0">
                        <Icon
                          name="calendaroutline"
                          className="icon-wrapper size-[16px] mr-[4px] stroke-foreground dark:stroke-[#ffffff]"
                        />
                        <span className="inline-block truncate">
                          {formatFeedDate(action.createdAt, i18n.language)}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </DashboardCard>

      <ActionItemModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onAcknowledge={(id) => {
          acknowledge(id);
          setSelectedItem(null);
        }}
        isAcknowledging={isAcknowledging}
        readOnly={user.role?.slug === USER_ROLE.DSP}
      />
    </>
  );
};

export default DspMyActionsAlerts;
