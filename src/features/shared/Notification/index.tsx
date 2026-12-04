import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { NOTIFICATION_KEYS_LIST } from '@api/common/notification.query.key';
import {
  useNotificationEventGroupSummaries,
  usePaginatedNotifications,
  useUnreadNotificationCount
} from '@api/notification';
import { queryClient } from '@api/QueryProvider';
import { notificationRepository } from '@api/repositories/notification';
import { USER_ROLE } from '@api/types/user.dto';
import {
  resyncNotificationsForLanguageChange,
  syncNotifications
} from '@api/utils/syncNotifications';
import {
  getDefaultRouteForUser,
  isRouteAccessibleForUser,
  normalizeRoutePath
} from '@config/routeAccess';
import { NOTIFICATION_EVENTS, NOTIFICATION_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import {
  getBlackoutTimesFallbackPath,
  getNotificationClickPath
} from '@helper/notificationClickPath';
import { formatNotificationForDisplay } from '@helper/notificationFormat';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { matchPath, useNavigate, useLocation } from 'react-router-dom';

import {
  markAllNotificationsAsRead,
  markNotificationsAsRead,
  resetNotifications
} from '@/db';
import { secureDB } from '@/db/secureDataBase';
import { notifyCareChangeAckRequired } from '@/helper/careChangeRejection';

import NotificationTypeGroupsTable from './components/NotificationTypeGroupsTable';
import { getNotificationIconConfig } from './notificationIconConfig';
import {
  normalizeNotificationEventGroupId,
  type NotificationEventGroupId
} from './utils/notificationDisplayGroups';

type FilterTab = 'all' | 'unread';

const Notification = () => {
  const { t, i18n } = useTranslation('notifications');
  const user = useAppSelector(currentUser);
  const navigate = useNavigate();
  const location = useLocation();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedEventGroup, setSelectedEventGroup] =
    useState<NotificationEventGroupId | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const { canView: canViewSupportTickets } = usePermission('SUPPORT_TICKETS');
  const canOpenSupportTickets = canViewSupportTickets;

  const previousRoute = getDefaultRouteForUser(
    user.role?.slug,
    user.permissions
  );

  const { isMobileLayout } = useResponsiveLayout();
  const routeEntry = Object.entries(ROUTES).find(([, route]) =>
    matchPath(route.path, location.pathname)
  );
  const routeKey = routeEntry?.[0];
  const routeData = routeEntry?.[1];
  const routeTitle = routeKey
    ? t(`routes:${routeKey}`, {
        defaultValue: routeData?.headerName || t('routes:DEFAULT')
      })
    : t('routes:DEFAULT');

  const {
    items: notifications,
    total,
    hasMore,
    isLoading,
    isLoadingMore,
    loadMore,
    reset
  } = usePaginatedNotifications({
    event: selectedEventGroup,
    status: filter === 'unread' ? NOTIFICATION_STATUS.UNREAD : null
  });

  const {
    data: eventGroupRows = [],
    isLoading: isEventGroupsLoading,
    isFetching: isEventGroupsFetching,
    refetch: refetchEventGroups
  } = useNotificationEventGroupSummaries();

  const { data: globalUnreadCount = 0 } = useUnreadNotificationCount();

  const showEventGroupsLoading =
    isEventGroupsLoading ||
    (isEventGroupsFetching && eventGroupRows.length === 0);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;
  const didInitialLoadRef = useRef(false);

  useEffect(() => {
    void (async () => {
      try {
        // Full server list for this page (not incremental IDB sync only).
        await reset();
        if (!didInitialLoadRef.current) {
          didInitialLoadRef.current = true;
          await resyncNotificationsForLanguageChange();
        }
      } catch (error) {
        console.error('Failed to refresh notifications', error);
      }
    })();
  }, [reset]);

  const previousLanguageRef = useRef(i18n.language);
  useEffect(() => {
    if (previousLanguageRef.current === i18n.language) {
      return;
    }
    previousLanguageRef.current = i18n.language;
    void (async () => {
      await resyncNotificationsForLanguageChange();
      await reset();
      await refetchEventGroups();
    })();
  }, [i18n.language, reset, refetchEventGroups]);

  useEffect(() => {
    return () => {
      const unreadIds = notificationsRef.current
        ?.filter((n) => n?.status === 'UNREAD')
        .map((n) => n?.id)
        .filter((id): id is string => !!id);

      if (!unreadIds || unreadIds.length === 0) return;
      if (!navigator.onLine) {
        markNotificationsAsRead(unreadIds);
      }
      (async () => {
        await notificationRepository.markAsRead(unreadIds);
        await syncNotifications();
      })();
    };
  }, []);

  const sortedNotifications = useMemo(() => {
    return [...notifications].sort(
      (a, b) =>
        new Date(b?.createdAt || 0).getTime() -
        new Date(a?.createdAt || 0).getTime()
    );
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    let list = sortedNotifications;
    if (selectedEventGroup) {
      list = list.filter(
        (n) =>
          normalizeNotificationEventGroupId(n?.event) === selectedEventGroup
      );
    }
    if (filter === 'unread') {
      return list.filter((n) => n?.status === NOTIFICATION_STATUS.UNREAD);
    }
    return list;
  }, [sortedNotifications, filter, selectedEventGroup]);

  /** Loaded rows matching bucket + All/Unread (for "Showing X of Y"). */
  const displayedListCount = filteredNotifications.length;

  /** Server total for the current list query (respects bucket + Unread tab). */
  const listTotal = total;

  const invalidateNotificationQueries = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.ALL_NOTIFICATIONS]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.EVENT_GROUP_SUMMARIES]
    });
  }, []);

  const handleEventGroupSelect = useCallback(
    (group: NotificationEventGroupId) => {
      setSelectedEventGroup((current) => (current === group ? null : group));
    },
    []
  );

  const handleClearAll = async () => {
    await notificationRepository.markAllAsCleared();
    await resetNotifications([]);
    await secureDB.setMeta('lastNotificationSyncAt', new Date().toISOString());
    setSelectedEventGroup(null);
    invalidateNotificationQueries();
    await reset();
  };

  const handleMarkAllAsRead = async () => {
    if (globalUnreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      if (!navigator.onLine) {
        await markAllNotificationsAsRead();
      } else {
        await notificationRepository.markAllAsRead();
        await syncNotifications();
      }
      invalidateNotificationQueries();
      await reset();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    setMarkingId(id);
    try {
      if (!navigator.onLine) {
        await markNotificationsAsRead([id]);
      } else {
        await notificationRepository.markAsRead([id]);
        await syncNotifications();
      }
      invalidateNotificationQueries();
      reset();
    } finally {
      setMarkingId(null);
    }
  };

  const getAccessibleNotificationPath = useCallback(
    (notification: {
      event?: string;
      message?: string | null;
      channel?: string | null;
    }) => {
      const candidatePath = getNotificationClickPath(notification, {
        role: user.role?.slug,
        canViewSupportTickets: canOpenSupportTickets
      });

      const canOpen = (path: string | null) =>
        Boolean(
          path &&
          isRouteAccessibleForUser(
            normalizeRoutePath(path),
            user.role?.slug,
            user.permissions
          )
        );

      if (canOpen(candidatePath)) return candidatePath;

      // Custom roles may manage exceptions from Blackout Times without Action Center.
      const blackoutPath = getBlackoutTimesFallbackPath(notification);
      if (blackoutPath && canOpen(blackoutPath)) return blackoutPath;

      return null;
    },
    [canOpenSupportTickets, user.permissions, user.role?.slug]
  );

  const handleNotificationClick = async (notification: {
    id?: string;
    event?: string;
    message?: string;
    channel?: string;
    status?: string;
  }) => {
    if (!notification.id) return;

    if (
      notification.event ===
        NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED &&
      user.role?.slug === USER_ROLE.DSP
    ) {
      notifyCareChangeAckRequired();
      if (notification.status === NOTIFICATION_STATUS.UNREAD) {
        void handleMarkAsRead(notification.id);
      }
      return;
    }

    const targetPath = getAccessibleNotificationPath(notification);

    // A notification without an authorized destination remains read-only.
    // The explicit "Mark as read" action is still available for unread rows.
    if (!targetPath) return;

    // Navigation must not wait for the network-backed mark-as-read request.
    navigate(targetPath);

    if (notification.status === NOTIFICATION_STATUS.UNREAD) {
      void handleMarkAsRead(notification.id);
    }
  };

  const hasAnyNotifications = sortedNotifications.length > 0;
  const showEmpty = !isLoading && filteredNotifications.length === 0;

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore || isLoading || isLoadingMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          loadMore();
        }
      },
      {
        root: null,
        rootMargin: '200px 0px',
        threshold: 0.1
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, isLoading, isLoadingMore, loadMore]);

  const emptyTitle = !hasAnyNotifications
    ? t('empty.allCaughtUpTitle')
    : t('empty.noUnreadTitle');
  const emptySubtitle = !hasAnyNotifications
    ? t('empty.allCaughtUpSubtitle')
    : t('empty.noUnreadSubtitle');

  return (
    <div className="flex flex-col gap-5 pt-[10px] sm:pt-0">
      {isMobileLayout && (
        <div className="inline-flex items-center gap-2">
          <Icon
            name="arrowLeft"
            onClick={() => navigate(previousRoute)}
            strokeWidth="2"
            className="size-[18px] stroke-grey500 relative top-[-1px]"
          />
          <h1 className="text-[14px] text-grey500 font-medium">{routeTitle}</h1>
        </div>
      )}

      <div className={clsx('', 'min-h-[min(55vh,480px)] flex flex-col')}>
        <div className="flex justify-between mb-[20px] gap-2 relative">
          <div className="flex items-center self-start rounded-[10px] border border-mediumDarkBorder h-[36px] p-[4px] bg-white md:p-[6px] md:h-auto lg:self-center absolute top-[-45px] right-0 sm:static dark:bg-base400 dark:border-base200">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={clsx(
                'rounded-[6px] px-4 text-[14px] capitalize min-w-[78px] text-center cursor-pointer py-1 md:py-1.25',
                filter === 'all'
                  ? 'bg-success700 text-[#ffffff]'
                  : 'text-grey500'
              )}
            >
              {t('filters.all')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={clsx(
                'rounded-[6px] px-4 text-[14px] capitalize min-w-[78px] text-center cursor-pointer py-1 md:py-1.25',
                filter === 'unread'
                  ? 'bg-success700 text-[#ffffff]'
                  : 'text-grey500'
              )}
            >
              {t('filters.unread')}
              {globalUnreadCount > 0 ? (
                <span
                  className={clsx(
                    'ml-1.5 rounded-full px-1 py-0.5 text-[10px] relative top-[-1px]',
                    filter === 'unread'
                      ? 'bg-white text-primary'
                      : 'bg-primary/10 text-primary dark:text-[#ffffff] dark:bg-base500'
                  )}
                >
                  {globalUnreadCount}
                </span>
              ) : null}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full justify-between sm:w-auto sm:justify-end">
            {listTotal > 0 && (
              <span className="inline-block text-[14px] text-grey500">
                {t('showingCount', {
                  count: displayedListCount,
                  total: listTotal
                })}
              </span>
            )}
            <div className="flex items-center gap-2">
              {globalUnreadCount > 0 ? (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={() => void handleMarkAllAsRead()}
                  className="py-2 px-4 rounded-[5px] text-[14px] font-medium text-primary bg-primary/5 border border-primary/20 cursor-pointer hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-primary/10 dark:border-primary/30 dark:text-brand200"
                >
                  {t('actions.markAllAsRead')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="py-2 px-4 border border-mediumDarkBorder rounded-[5px] text-[14px] font-grey500 bg-white cursor-pointer dark:bg-base400 dark:border-base200"
              >
                {t('clearAll')}
              </button>
            </div>
          </div>
        </div>

        <NotificationTypeGroupsTable
          rows={eventGroupRows}
          selectedGroup={selectedEventGroup}
          onSelectGroup={handleEventGroupSelect}
          isLoading={showEventGroupsLoading}
        />

        {selectedEventGroup ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-grey500">
              {t('eventGroups.viewingBucket', {
                type: t(`eventGroups.types.${selectedEventGroup}`, {
                  defaultValue: selectedEventGroup
                })
              })}
            </p>
            <button
              type="button"
              onClick={() => setSelectedEventGroup(null)}
              className="text-sm font-medium text-primary cursor-pointer hover:underline"
            >
              {t('eventGroups.clearBucket')}
            </button>
          </div>
        ) : null}

        {isLoading ? (
          <div className="flex flex-1 flex-col gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-10px border border-border bg-card p-4 flex gap-4"
              >
                <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 bg-muted rounded" />
                  <div className="h-3 w-2/3 bg-muted rounded" />
                  <div className="h-3 w-1/4 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : showEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center bg-[#ffffff] rounded-[10px] border border-mediumDarkBorder dark:border-base200 dark:bg-base400">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border">
              <Icon
                name={!hasAnyNotifications ? 'notification' : 'noresultfound'}
                className="icon-wrapper h-8 w-8 text-muted-foreground"
              />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              {emptyTitle}
            </h3>
            <p className="max-w-sm text-sm leading-5 text-Gray-400">
              {emptySubtitle}
            </p>
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {filteredNotifications.map((notification) => {
                if (!notification?.id) return null;
                const config = getNotificationIconConfig(notification.event);
                const { title: displayTitle, message: displayMessage } =
                  formatNotificationForDisplay(notification);
                const isUnread =
                  notification.status === NOTIFICATION_STATUS.UNREAD;
                const isClickable = Boolean(
                  getAccessibleNotificationPath(notification)
                );

                return (
                  <li key={notification.id}>
                    <div
                      role={isClickable ? 'button' : undefined}
                      tabIndex={isClickable ? 0 : undefined}
                      onClick={
                        isClickable
                          ? () => handleNotificationClick(notification)
                          : undefined
                      }
                      onKeyDown={(event) => {
                        if (!isClickable) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          void handleNotificationClick(notification);
                        }
                      }}
                      className={clsx(
                        'group flex flex-col gap-3 rounded-10px border border-mediumDarkBorder bg-white p-4 transition-all duration-200 sm:flex-row sm:items-start sm:justify-between sm:gap-4 dark:bg-base400 dark:border-base200',
                        isClickable && 'cursor-pointer',
                        isUnread
                          ? 'border-l-[3px] border-l-primary border-t-border border-r-border border-b-border shadow-sm hover:shadow-rowdropdown'
                          : 'border-border hover:border-base300! hover:shadow-rowdropdown'
                      )}
                    >
                      <div className="flex min-w-0 flex-1 gap-3 sm:gap-4">
                        <div
                          className={clsx(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                            config.bgClass
                          )}
                        >
                          <Icon
                            name={config.name}
                            className={clsx(
                              'icon-wrapper h-5 w-5',
                              config.className
                            )}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h4 className="text-sm font-semibold leading-5 text-grey500 sm:text-base sm:leading-6">
                              {displayTitle}
                            </h4>
                            {isUnread && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-redlight/80 px-2 py-0.5 text-10px font-medium uppercase tracking-wide text-reddarklight relative top-[-1px] dark:bg-[#272424]">
                                <span className="h-1.5 w-1.5 rounded-full bg-reddark" />
                                {t('badge.new')}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-normal leading-5 text-grey400 sm:text-base sm:leading-6 dark:text-[#ffffff] dark:opacity-60">
                            {displayMessage}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-3 sm:hidden">
                            <span className="text-xs font-normal text-Gray-400">
                              {formatDateTime12Hour(notification.createdAt)}
                            </span>
                            {isUnread && (
                              <Button
                                variant="none"
                                isDisabled={markingId === notification.id}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleMarkAsRead(
                                    notification.id as string
                                  );
                                }}
                                className="text-xs! font-medium text-primarylight underline-offset-2 hover:underline"
                              >
                                {t('actions.markAsRead')}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="hidden shrink-0 flex-col items-end gap-2 sm:flex">
                        <span className="text-xs font-normal whitespace-nowrap text-Gray-400 sm:text-sm dark:text-[#ffffff] dark:opacity-85">
                          {formatDateTime12Hour(notification.createdAt)}
                        </span>
                        {isUnread && (
                          <Button
                            variant="none"
                            isDisabled={markingId === notification.id}
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleMarkAsRead(notification.id as string);
                            }}
                            className="text-xs! font-medium text-primarylight underline-offset-2 hover:underline"
                          >
                            {t('actions.markAsRead')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {hasMore && (
              <div
                ref={loadMoreRef}
                className="mt-4 flex min-h-10 items-center justify-center"
              >
                {isLoadingMore ? (
                  <span className="text-sm text-muted-foreground">
                    {t('loading.more')}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {t('loading.scrollForMore')}
                  </span>
                )}
              </div>
            )}

            {!hasMore && sortedNotifications.length > 0 && (
              <p className="mt-4 text-center text-sm text-muted-foreground">
                {t('endOfList')}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Notification;
