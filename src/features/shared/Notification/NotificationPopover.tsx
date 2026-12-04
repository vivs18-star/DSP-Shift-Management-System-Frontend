import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject
} from 'react';

import { NOTIFICATION_KEYS_LIST } from '@api/common/notification.query.key';
import { usePaginatedNotifications } from '@api/notification';
import { queryClient } from '@api/QueryProvider';
import { notificationRepository } from '@api/repositories/notification';
import { USER_ROLE } from '@api/types/user.dto';
import {
  resyncNotificationsForLanguageChange,
  syncNotifications
} from '@api/utils/syncNotifications';
import {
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
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { markAllNotificationsAsRead, markNotificationsAsRead } from '@/db';
import { notifyCareChangeAckRequired } from '@/helper/careChangeRejection';

import { getNotificationIconConfig } from './notificationIconConfig';

type NotificationPopoverProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLButtonElement | null>;
};

const POPOVER_WIDTH = 380;
const POPOVER_MAX_HEIGHT = 520;
const VIEWPORT_PADDING = 12;
/** Faster first paint in the dropdown. */
const POPOVER_PAGE_SIZE = 10;
/** Soft cap so the panel stays usable; older items open on the full page. */
const POPOVER_MAX_ITEMS = 50;

const NotificationPopover = ({
  open,
  onClose,
  anchorRef
}: NotificationPopoverProps) => {
  const { t, i18n } = useTranslation('notifications');
  const user = useAppSelector(currentUser);
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const { canView: canViewSupportTickets } = usePermission('SUPPORT_TICKETS');

  const {
    items: notifications,
    hasMore,
    isLoading,
    isLoadingMore,
    isError,
    loadMore,
    reset
  } = usePaginatedNotifications({
    pageSize: POPOVER_PAGE_SIZE,
    maxItems: POPOVER_MAX_ITEMS
  });

  const measurePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return null;

    const rect = anchor.getBoundingClientRect();
    const width = Math.min(
      POPOVER_WIDTH,
      window.innerWidth - VIEWPORT_PADDING * 2
    );
    const gap = 8;
    const spaceBelow =
      window.innerHeight - rect.bottom - gap - VIEWPORT_PADDING;
    const spaceAbove = rect.top - gap - VIEWPORT_PADDING;
    const preferBelow = spaceBelow >= 240 || spaceBelow >= spaceAbove;
    const maxHeight = Math.min(
      POPOVER_MAX_HEIGHT,
      Math.max(220, preferBelow ? spaceBelow : spaceAbove)
    );
    const top = preferBelow
      ? rect.bottom + gap
      : Math.max(VIEWPORT_PADDING, rect.top - gap - maxHeight);
    const left = Math.min(
      Math.max(VIEWPORT_PADDING, rect.right - width),
      window.innerWidth - width - VIEWPORT_PADDING
    );

    return { top, left, width, maxHeight };
  }, [anchorRef]);

  const updatePosition = useCallback(() => {
    const next = measurePosition();
    if (next) setPosition(next);
  }, [measurePosition]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        panelRef.current?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    const timeoutId = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown, true);
    }, 0);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, anchorRef]);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      try {
        await reset();
        await resyncNotificationsForLanguageChange();
      } catch (error) {
        console.error('Failed to refresh notifications', error);
      }
    })();
  }, [open, reset]);

  const previousLanguageRef = useRef(i18n.language);
  useEffect(() => {
    if (!open) return;
    if (previousLanguageRef.current === i18n.language) return;
    previousLanguageRef.current = i18n.language;
    void (async () => {
      await resyncNotificationsForLanguageChange();
      await reset();
    })();
  }, [i18n.language, open, reset]);

  const sortedNotifications = useMemo(
    () =>
      [...notifications].sort(
        (a, b) =>
          new Date(b?.createdAt || 0).getTime() -
          new Date(a?.createdAt || 0).getTime()
      ),
    [notifications]
  );

  const unreadCount = useMemo(
    () =>
      sortedNotifications.filter(
        (n) => n?.status === NOTIFICATION_STATUS.UNREAD
      ).length,
    [sortedNotifications]
  );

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
  }, []);

  const handleMarkAsRead = useCallback(
    async (id: string) => {
      if (!navigator.onLine) {
        await markNotificationsAsRead([id]);
      } else {
        await notificationRepository.markAsRead([id]);
        await syncNotifications();
      }
      invalidateNotificationQueries();
      await reset();
    },
    [invalidateNotificationQueries, reset]
  );

  const handleMarkAllAsRead = useCallback(async () => {
    if (unreadCount === 0 || markingAll) return;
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
  }, [unreadCount, markingAll, invalidateNotificationQueries, reset]);

  const getAccessibleNotificationPath = useCallback(
    (notification: {
      event?: string;
      message?: string | null;
      channel?: string | null;
    }) => {
      const candidatePath = getNotificationClickPath(notification, {
        role: user.role?.slug,
        canViewSupportTickets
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

      const blackoutPath = getBlackoutTimesFallbackPath(notification);
      if (blackoutPath && canOpen(blackoutPath)) return blackoutPath;

      return null;
    },
    [canViewSupportTickets, user.permissions, user.role?.slug]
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
      onClose();
      if (notification.status === NOTIFICATION_STATUS.UNREAD) {
        void handleMarkAsRead(notification.id);
      }
      return;
    }

    const targetPath = getAccessibleNotificationPath(notification);
    if (!targetPath) return;

    onClose();
    navigate(targetPath);

    if (notification.status === NOTIFICATION_STATUS.UNREAD) {
      void handleMarkAsRead(notification.id);
    }
  };

  useEffect(() => {
    const target = loadMoreRef.current;
    const root = listRef.current;
    if (!open || !target || !root || !hasMore || isLoading || isLoadingMore) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          void loadMore();
        }
      },
      {
        root,
        rootMargin: '120px 0px',
        threshold: 0.1
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [
    open,
    hasMore,
    isLoading,
    isLoadingMore,
    loadMore,
    sortedNotifications.length
  ]);

  if (!open || !position) return null;

  const showError = !isLoading && Boolean(isError);
  const showEmpty =
    !isLoading && !showError && sortedNotifications.length === 0;

  const panel = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={t('title')}
      className="fixed z-100 flex flex-col overflow-hidden rounded-xl border border-mediumDarkBorder bg-white shadow-[0_12px_32px_rgba(8,50,57,0.16)] dark:border-base200 dark:bg-base400"
      style={{
        top: position.top,
        left: position.left,
        width: position.width,
        maxHeight: position.maxHeight
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-mediumDarkBorder px-4 py-3 dark:border-base200">
        <h2 className="text-[15px] font-semibold text-grey500 dark:text-white">
          {t('title')}
        </h2>
        <div className="flex items-center gap-2">
          {unreadCount > 0 ? (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllAsRead()}
              className="cursor-pointer text-[13px] font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-60 dark:text-brand200"
            >
              {t('actions.markAllAsRead')}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={t('closeAria')}
            onClick={onClose}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-grey400 transition-colors hover:bg-muted/60 hover:text-grey500 dark:hover:bg-base500 dark:hover:text-white"
          >
            <Icon name="x" className="size-4 stroke-current" />
          </button>
        </div>
      </div>

      <div
        ref={listRef}
        className="overflow-y-auto overscroll-contain"
        style={{ maxHeight: Math.max(160, position.maxHeight - 98) }}
      >
        {isLoading ? (
          <div className="flex flex-col gap-1 p-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-lg px-3 py-3 flex gap-3"
              >
                <div className="h-9 w-9 rounded-md bg-muted shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/5 bg-muted rounded" />
                  <div className="h-3 w-4/5 bg-muted rounded" />
                  <div className="h-3 w-1/3 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : showError ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center"
          >
            <h3 className="text-sm font-semibold text-foreground">
              {t('error.loadFailedTitle')}
            </h3>
            <p className="text-xs leading-5 text-Gray-400">
              {t('error.loadFailedSubtitle')}
            </p>
            <button
              type="button"
              onClick={() => void reset()}
              className="mt-1 cursor-pointer text-[13px] font-medium text-primary hover:underline dark:text-brand200"
            >
              {t('actions.retry')}
            </button>
          </div>
        ) : showEmpty ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border">
              <Icon
                name="notification"
                className="icon-wrapper h-6 w-6 text-muted-foreground"
              />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              {t('empty.allCaughtUpTitle')}
            </h3>
            <p className="text-xs leading-5 text-Gray-400">
              {t('empty.allCaughtUpSubtitle')}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col py-1">
            {sortedNotifications.map((notification) => {
              if (!notification?.id) return null;
              const config = getNotificationIconConfig(notification.event);
              const { title: displayTitle, message: displayMessage } =
                formatNotificationForDisplay(notification);
              const isUnread =
                notification.status === NOTIFICATION_STATUS.UNREAD;
              const isClickable = Boolean(
                getAccessibleNotificationPath(notification) ||
                (notification.event ===
                  NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED &&
                  user.role?.slug === USER_ROLE.DSP)
              );

              return (
                <li key={notification.id}>
                  <div
                    role={isClickable ? 'button' : undefined}
                    tabIndex={isClickable ? 0 : undefined}
                    onClick={
                      isClickable
                        ? () => void handleNotificationClick(notification)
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
                      'flex gap-3 px-4 py-3 transition-colors',
                      isClickable && 'cursor-pointer',
                      isUnread
                        ? 'bg-primary/4 hover:bg-muted/70 dark:bg-primary/10 dark:hover:bg-base500'
                        : 'hover:bg-muted/60 dark:hover:bg-base500'
                    )}
                  >
                    <div
                      className={clsx(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-md',
                        config.bgClass
                      )}
                    >
                      <Icon
                        name={config.name}
                        className={clsx(
                          'icon-wrapper h-4 w-4',
                          config.className
                        )}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4
                          className={clsx(
                            'text-[13px] leading-5 text-grey500 dark:text-white',
                            isUnread ? 'font-semibold' : 'font-medium'
                          )}
                        >
                          {displayTitle}
                        </h4>
                        {isUnread ? (
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-destructive" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-grey400 dark:text-white/70">
                        {displayMessage}
                      </p>
                      <p className="mt-1.5 text-[11px] text-Gray-400 dark:text-white/55">
                        {formatDateTime12Hour(notification.createdAt)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && !showEmpty && !showError && !isLoading ? (
          <div
            ref={loadMoreRef}
            className="flex min-h-8 items-center justify-center px-4 py-2"
          >
            <span className="text-xs text-muted-foreground">
              {isLoadingMore ? t('loading.more') : t('loading.scrollForMore')}
            </span>
          </div>
        ) : null}
      </div>

      {!isLoading ? (
        <div className="shrink-0 border-t border-mediumDarkBorder px-4 py-2.5 dark:border-base200">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate(ROUTES.NOTIFICATIONS.path);
            }}
            className="w-full cursor-pointer text-center text-[13px] font-medium text-primary hover:underline dark:text-brand200"
          >
            {t('actions.seeFullList')}
          </button>
        </div>
      ) : null}
    </div>
  );

  return createPortal(panel, document.body);
};

export default NotificationPopover;
