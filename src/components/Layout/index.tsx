import {
  PropsWithChildren,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { careSessionQueryKey } from '@api/careSession';
import { aiAssistQueryKeyMap } from '@api/common/aiAssist.queryKey';
import { blackoutTimeQueryKeyMap } from '@api/common/blackoutTime.queryKey';
import { NOTIFICATION_KEYS_LIST } from '@api/common/notification.query.key';
import { useGetOrganizationSettings } from '@api/organization';
import { queryClient } from '@api/QueryProvider';
import { notificationRepository } from '@api/repositories/notification';
import {
  NotificationDTO,
  NotificationIDBSchema
} from '@api/types/notification.dto';
import {
  USER_ROLE,
  effectiveAdminPortalRoleSlug,
  isFamilyPortalRole
} from '@api/types/user.dto';
import { syncNotifications } from '@api/utils/syncNotifications';
import Header from '@components/Header';
import AdminMobileBottomNav from '@components/mobile/AdminMobileBottomNav';
import DspMobileBottomNav from '@components/mobile/DspMobileBottomNav';
import Sidebar from '@components/Sidebar';
import { DESKTOP_MIN_WIDTH } from '@constant/breakpoints';
import { NOTIFICATION_EVENTS } from '@constant/index';
import {
  ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS,
  adminPhoneBottomNavScrollPadding,
  DSP_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS,
  dspPhoneBottomNavScrollPadding
} from '@constant/mobileLayout';
import { ROUTES } from '@constant/routesPath';
import { ACTION_ITEM_KEY_NAME } from '@features/admin/ActionCenter/api/query-keys';
import { ClientChecklistJobsTray } from '@features/admin/Clients/components/ClientChecklistJobsTray';
import {
  DashboardCustomizeProvider,
  useDashboardCustomizeOptional
} from '@features/admin/Dashboard/context/DashboardCustomizeContext';
import UnsyncedLogoutGuardModal from '@features/Authentication/components/UnsyncedLogoutGuardModal';
import { DspShiftModalProvider } from '@features/Caregiver/shared/DspShiftModalProvider';
import { FamilyReportNoteProvider } from '@features/Family/components/FamilyReportNoteProvider';
import HelpChatWidget from '@features/help-chat/HelpChatWidget';
import DspTrainingModalProvider from '@features/Training/DspTrainingModalProvider';
import { notifyCareChangeAckRequired } from '@helper/careChangeRejection';
import { formatNotificationForDisplay } from '@helper/notificationFormat';
import { useSocketListener } from '@hooks/socket';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import SectionErrorBoundary from '@lib/Common/ErrorBoundary/SectionErrorBoundary';
import Footer from '@lib/Common/Footer';
import Icon from '@lib/Common/Icon';
import { usePWAContext } from '@lib/Common/PWAContext';
import PWAInstallModal from '@lib/Common/PWAInstallModal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { matchPath, Outlet, useLocation } from 'react-router-dom';

import {
  setMultipleSystemSetting,
  getAllNotifications,
  markNotificationsAsRead
} from '@/db';

interface ExtendedNotificationDTO extends NotificationDTO {
  templateChannel?: string;
}

const renderMessageWithPhoneLinks = (message: string) => {
  if (!message) return null;
  // Match standard phone number structures:
  // e.g. +1 (123) 456-7890, 123-456-7890, (123) 456 7890, 1234567890, etc.
  const phoneRegex =
    /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
  const parts = message.split(phoneRegex);
  const matches = message.match(phoneRegex);
  if (!matches) {
    return message;
  }

  return parts.reduce<(string | ReactElement)[]>((acc, part, i) => {
    acc.push(part);
    if (matches[i]) {
      const phoneNumber = matches[i];
      acc.push(
        <a
          key={i}
          href={`tel:${phoneNumber.replace(/[^\d+]/g, '')}`}
          className="text-primary hover:underline font-semibold whitespace-nowrap cursor-pointer pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {phoneNumber}
        </a>
      );
    }
    return acc;
  }, []);
};

const resolvePhoneCallNotification = async (
  incoming?: NotificationDTO | null
): Promise<NotificationDTO | null> => {
  try {
    const local = await getAllNotifications();
    if (incoming?.id) {
      const matched = local.find((n) => n.id === incoming.id);
      if (matched) {
        return matched;
      }
    }

    const unreadPhoneCall = local.find(
      (n: NotificationIDBSchema) =>
        n.status === 'UNREAD' && n.channel === 'PHONE_CALL'
    );

    return unreadPhoneCall ?? incoming ?? null;
  } catch {
    return incoming ?? null;
  }
};

const LayoutMainScroll = ({ children }: PropsWithChildren) => {
  const customize = useDashboardCustomizeOptional();
  const isDashboardCustomize = customize?.isCustomizeMode ?? false;
  const { pathname } = useLocation();
  const isAiAnalyticsPage = pathname.includes('/ai-analytics');
  const isRolesPermissionsPage = pathname.includes('/roles-permissions');
  const isViewportLockedPage = isAiAnalyticsPage || isRolesPermissionsPage;
  const isClientFormPage = Boolean(
    matchPath(ROUTES.ADMIN_CREATE_CLIENT.path, pathname) ||
    matchPath(ROUTES.ADMIN_EDIT_CLIENT.path, pathname) ||
    matchPath(ROUTES.ADMIN_VIEW_CLIENT.path, pathname)
  );
  const isDspFormPage = Boolean(
    matchPath(ROUTES.ADMIN_CREATE_USER.path, pathname) ||
    matchPath(ROUTES.ADMIN_UPDATE_USER.path, pathname)
  );
  const isFullscreenFormPage = isClientFormPage || isDspFormPage;
  const { isPhoneLayout } = useResponsiveLayout();
  const user = useAppSelector(currentUser);
  const isDspPortal = user?.role?.slug === USER_ROLE.DSP;
  const adminPortalRole = effectiveAdminPortalRoleSlug(user?.role?.slug);
  const isAdminPortal =
    adminPortalRole === USER_ROLE.ADMIN ||
    adminPortalRole === USER_ROLE.SUPERADMIN;

  const usesMobileBottomNavPadding =
    !isDashboardCustomize && (isDspPortal || isAdminPortal);

  const phoneScrollPaddingBottom =
    usesMobileBottomNavPadding && isPhoneLayout
      ? isAdminPortal
        ? adminPhoneBottomNavScrollPadding()
        : isDspPortal
          ? dspPhoneBottomNavScrollPadding()
          : undefined
      : undefined;

  return (
    <div
      style={
        phoneScrollPaddingBottom
          ? { paddingBottom: phoneScrollPaddingBottom }
          : undefined
      }
      className={clsx(
        'flex min-h-0 flex-1 flex-col bg-surface md:bg-background [&>*]:min-h-0',
        isFullscreenFormPage &&
          '[&>*]:flex [&>*]:min-h-0 [&>*]:flex-1 [&>*]:flex-col',
        isViewportLockedPage &&
          '[&>*]:flex [&>*]:min-h-0 [&>*]:flex-1 [&>*]:flex-col',
        isViewportLockedPage &&
          (isRolesPermissionsPage
            ? 'min-h-0 flex-1 p-2 lg:p-3'
            : 'min-h-0 flex-1 overflow-hidden p-2 lg:p-3'),
        isFullscreenFormPage && 'min-h-0 flex-1 overflow-hidden',
        !isViewportLockedPage && !isFullscreenFormPage && 'overflow-y-auto',
        isDashboardCustomize
          ? 'p-0 sm:p-0 lg:p-0'
          : !isViewportLockedPage &&
              !isFullscreenFormPage &&
              (usesMobileBottomNavPadding
                ? 'px-[8px] pt-[8px] sm:px-4 sm:pt-4 lg:px-[20px] lg:pt-[20px]'
                : 'p-[8px] sm:p-4 lg:p-[20px]'),
        isFullscreenFormPage &&
          (usesMobileBottomNavPadding
            ? 'min-h-0 flex-1 px-[8px] pt-[8px] pb-0 sm:px-4 sm:pt-4 sm:pb-0 lg:px-[20px] lg:pt-[20px] lg:pb-0'
            : 'min-h-0 flex-1 px-[8px] pt-[8px] pb-0 sm:px-4 sm:pt-4 sm:pb-0 lg:px-[20px] lg:pt-[20px] lg:pb-0'),
        !isDashboardCustomize &&
          !isViewportLockedPage &&
          !isFullscreenFormPage &&
          !isPhoneLayout &&
          isDspPortal &&
          `${DSP_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS} md:pb-4 lg:pb-[20px]`,
        !isDashboardCustomize &&
          !isViewportLockedPage &&
          !isFullscreenFormPage &&
          !isPhoneLayout &&
          isAdminPortal &&
          `${ADMIN_PHONE_BOTTOM_NAV_SCROLL_PADDING_CLASS} md:pb-4 lg:pb-[20px]`
      )}
    >
      {children}
    </div>
  );
};

type LayoutShellProps = PropsWithChildren<{
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  isDspPortal: boolean;
  isFamilyPortal: boolean;
  isAdminPortal: boolean;
  showPwaModal: boolean;
  handlePwaDismiss: (doNotRemind: boolean) => void;
  handlePwaInstall: () => Promise<void>;
  activePhoneCallNotification: NotificationDTO | null;
  phoneCallDisplay: ReturnType<typeof formatNotificationForDisplay> | null;
  handleClosePhoneCallModal: () => void;
  t: ReturnType<typeof useTranslation>['t'];
}>;

const LayoutShell = ({
  children,
  isSidebarOpen,
  toggleSidebar,
  isDspPortal,
  isFamilyPortal,
  isAdminPortal,
  showPwaModal,
  handlePwaDismiss,
  handlePwaInstall,
  activePhoneCallNotification,
  phoneCallDisplay,
  handleClosePhoneCallModal,
  t
}: LayoutShellProps) => {
  const customize = useDashboardCustomizeOptional();
  const isDashboardCustomize = customize?.isCustomizeMode ?? false;
  const { pathname } = useLocation();
  const isAiAnalyticsPage = pathname.includes('/ai-analytics');

  if (isDashboardCustomize) {
    return (
      <div className="fixed inset-x-0 bottom-0 top-[var(--app-update-banner-height,0px)] z-[100] flex min-h-0 flex-col overflow-hidden">
        {children || <Outlet />}
      </div>
    );
  }

  return (
    <div
      className={clsx(
        // `fixed inset-0` (not h-screen/dvh): CSS zoom from UI scale ignores
        // viewport units, so a dvh shell grows taller than the window and the
        // document scrolls — dragging sidebar logout and footer off-screen.
        // `top` follows the "Update available" banner height (0 when hidden)
        // so the banner pushes the header down instead of covering it.
        'fixed inset-x-0 bottom-0 top-[var(--app-update-banner-height,0px)] flex min-w-0 overflow-hidden [--app-sidebar-offset:0px]',
        isDspPortal && 'dsp-portal',
        isFamilyPortal && 'family-portal',
        isSidebarOpen
          ? 'xl:[--app-sidebar-offset:270px]'
          : 'xl:[--app-sidebar-offset:78px]'
      )}
    >
      <SectionErrorBoundary section="sidebar" fallback={null}>
        <Sidebar toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} />
      </SectionErrorBoundary>
      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden transition-all duration-300 ease-in-out">
        <div className="sticky top-0 z-30 shrink-0 border-b border-border bg-surface">
          <SectionErrorBoundary section="header" fallback={null}>
            <Header toggleSidebar={toggleSidebar} />
          </SectionErrorBoundary>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <LayoutMainScroll>{children || <Outlet />}</LayoutMainScroll>
          {!isDashboardCustomize && !isAiAnalyticsPage ? (
            <Footer
              contentClassName="md:text-10px lg:text-xs"
              parentClassName="shrink-0"
            />
          ) : null}
        </div>
      </div>
      {!isDashboardCustomize && isDspPortal ? (
        <SectionErrorBoundary section="dsp-bottom-nav" fallback={null}>
          <DspMobileBottomNav />
        </SectionErrorBoundary>
      ) : null}
      {!isDashboardCustomize && isAdminPortal ? <AdminMobileBottomNav /> : null}
      <PWAInstallModal
        isOpen={showPwaModal}
        onClose={handlePwaDismiss}
        onInstall={handlePwaInstall}
      />
      {activePhoneCallNotification ? (
        <>
          <style>{`
            @keyframes slideInFromRight {
              0% {
                transform: translateX(120%) scale(0.95);
                opacity: 0;
              }
              100% {
                transform: translateX(0) scale(1);
                opacity: 1;
              }
            }
            .push-notification-toast {
              animation: slideInFromRight 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
          `}</style>
          <div className="pointer-events-none fixed top-6 right-6 z-[9999] w-full max-w-[360px] sm:max-w-[400px]">
            <div className="push-notification-toast pointer-events-auto flex w-full flex-col overflow-hidden rounded-xl border border-border/80 border-l-4 border-l-primary bg-card/95 shadow-[0_10px_40px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all duration-300 hover:shadow-[0_12px_48px_rgba(0,0,0,0.16)]">
              <div className="flex items-center justify-between border-b border-border/40 bg-muted/30 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon name="phone" className="h-3 w-3" />
                  </div>
                  <span className="text-[10px] font-bold tracking-wider text-muted-foreground/80 uppercase">
                    {t('phoneCall.header')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-medium text-muted-foreground/50">
                    {t('phoneCall.now')}
                  </span>
                  <button
                    type="button"
                    onClick={handleClosePhoneCallModal}
                    className="cursor-pointer rounded-full p-1 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
                    aria-label={t('phoneCall.dismissAria')}
                  >
                    <Icon name="close" className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-3 p-4">
                <div className="flex flex-col gap-1">
                  <h4 className="text-sm leading-tight font-bold tracking-tight text-foreground">
                    {phoneCallDisplay?.title || t('phoneCall.fallbackTitle')}
                  </h4>
                  <p className="max-h-[120px] overflow-y-auto pr-1 text-xs leading-relaxed font-normal whitespace-pre-wrap text-muted-foreground">
                    {renderMessageWithPhoneLinks(
                      phoneCallDisplay?.message ??
                        activePhoneCallNotification.message ??
                        ''
                    )}
                  </p>
                </div>
                <div className="flex items-center justify-end border-t border-border/40 pt-3">
                  <button
                    type="button"
                    onClick={handleClosePhoneCallModal}
                    className="cursor-pointer rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/95 hover:shadow"
                  >
                    {t('phoneCall.acknowledge')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
      {!isDashboardCustomize ? (
        <SectionErrorBoundary section="help-chat" fallback={null}>
          <HelpChatWidget />
        </SectionErrorBoundary>
      ) : null}
    </div>
  );
};

const Layout = ({ children }: PropsWithChildren) => {
  const { t, i18n } = useTranslation('notifications');
  // Initialize sidebar state based on screen size
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => window.innerWidth >= DESKTOP_MIN_WIDTH
  );
  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  // Handle window resize to auto-adjust sidebar on screen size change
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= DESKTOP_MIN_WIDTH) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fixed overlays rendered outside this tree (e.g. the toast containers in
  // App.tsx) cannot inherit `--app-sidebar-offset`, so mirror the state onto
  // <html> and let CSS resolve the offset from there.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.appSidebar = isSidebarOpen ? 'open' : 'collapsed';
    return () => {
      delete root.dataset.appSidebar;
    };
  }, [isSidebarOpen]);

  const [activePhoneCallNotification, setActivePhoneCallNotification] =
    useState<NotificationDTO | null>(null);

  const phoneCallDisplay = useMemo(() => {
    if (!activePhoneCallNotification) {
      return null;
    }
    // Formatter reads i18n.t for shift-running copy, so language must invalidate this.
    void i18n.language;
    return formatNotificationForDisplay(activePhoneCallNotification);
  }, [activePhoneCallNotification, i18n.language]);

  const handleClosePhoneCallModal = useCallback(async () => {
    if (!activePhoneCallNotification) return;
    const id = activePhoneCallNotification.id;
    try {
      if (!navigator.onLine) {
        await markNotificationsAsRead([id]);
      } else {
        await notificationRepository.markAsRead([id]);
        await syncNotifications();
      }
      queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_KEYS_LIST.ALL_NOTIFICATIONS]
      });
      queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS]
      });
      queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT]
      });
    } catch (error) {
      console.error(
        '[PhoneCallModal] Error marking notification as read:',
        error
      );
    } finally {
      setActivePhoneCallNotification(null);
      try {
        const nextUnread = await resolvePhoneCallNotification();
        if (nextUnread) {
          setActivePhoneCallNotification(nextUnread);
        }
      } catch {
        // ignore
      }
    }
  }, [activePhoneCallNotification]);

  const handleNotification = useCallback(async (data: NotificationDTO) => {
    try {
      await syncNotifications();
    } catch {
      // Ignore sync failures; badge/list will refresh on next successful sync.
    }

    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.ALL_NOTIFICATIONS]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT]
    });

    if (
      data?.event === 'SHIFT_IS_RUNNING' ||
      data?.event === 'SHIFT_HANDOFF_AVAILABLE'
    ) {
      window.dispatchEvent(new CustomEvent('rivergrand:visit-sync-needed'));
    }

    if (data?.event === NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED) {
      notifyCareChangeAckRequired();
    }

    if (data?.event === NOTIFICATION_EVENTS.TWO_TO_ONE_CONFIRM_REQUEST) {
      void queryClient.invalidateQueries({
        queryKey: careSessionQueryKey.myConfirmation()
      });
      void queryClient.invalidateQueries({
        queryKey: ['care-session-confirmation']
      });
      void queryClient.invalidateQueries({
        queryKey: ['care-session-confirmations']
      });
    }

    // Help Chat escalations and other ticket events should refresh the queue
    // for anyone currently viewing Support Tickets, and live Help Chat sessions.
    if (data?.event === NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE) {
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
      void queryClient.invalidateQueries({ queryKey: ['help-chat-session'] });
    }

    if (data?.event === NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY) {
      void queryClient.invalidateQueries({
        queryKey: aiAssistQueryKeyMap.checklistJobs()
      });
    }

    // Socket emit is a ping (no payload). Any new admin alert — including blackout
    // exception requests — should refresh pending exceptions and Action Center.
    void queryClient.invalidateQueries({
      queryKey: blackoutTimeQueryKeyMap.pendingExceptions()
    });
    void queryClient.invalidateQueries({
      queryKey: [ACTION_ITEM_KEY_NAME.LIST]
    });
    void queryClient.invalidateQueries({
      queryKey: [ACTION_ITEM_KEY_NAME.ALERT_GROUP_SUMMARY]
    });

    if (
      data &&
      (data.channel === 'PHONE_CALL' ||
        (data as ExtendedNotificationDTO).templateChannel === 'PHONE_CALL')
    ) {
      const resolved = await resolvePhoneCallNotification(data);
      if (resolved) {
        setActivePhoneCallNotification(resolved);
      }
    } else {
      try {
        const unreadPhoneCall = await resolvePhoneCallNotification();
        if (unreadPhoneCall) {
          setActivePhoneCallNotification(unreadPhoneCall);
        }
      } catch (err) {
        console.error(
          '[Layout] Error checking unread phone calls on notification emit:',
          err
        );
      }
    }
  }, []);

  const user = useAppSelector(currentUser);
  const isDspPortal = user?.role?.slug === USER_ROLE.DSP;
  const isFamilyPortal = isFamilyPortalRole(user?.role?.slug);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.portal = isDspPortal ? 'dsp' : 'app';
    return () => {
      delete root.dataset.portal;
    };
  }, [isDspPortal]);

  const adminPortalRole = effectiveAdminPortalRoleSlug(user?.role?.slug);
  const isAdminPortal =
    adminPortalRole === USER_ROLE.ADMIN ||
    adminPortalRole === USER_ROLE.SUPERADMIN;
  const canLoadOrganizationSettings = !isFamilyPortal;

  const { data: systemSettings } = useGetOrganizationSettings({
    enabled: canLoadOrganizationSettings
  });

  useEffect(() => {
    if (systemSettings) {
      const arraySystemSetting = Object.entries(systemSettings).map(
        ([key, value]) => ({ key, value: value || null })
      );
      setMultipleSystemSetting(arraySystemSetting);
    }
  }, [systemSettings]);

  useEffect(() => {
    const checkUnreadPhoneCalls = async () => {
      try {
        await syncNotifications();
      } catch {
        // Network/sync failure — fall through to read whatever is cached locally
      }
      try {
        const unreadPhoneCall = await resolvePhoneCallNotification();
        if (unreadPhoneCall) {
          setActivePhoneCallNotification(unreadPhoneCall);
        }
      } catch (err) {
        console.error('Error checking unread phone calls:', err);
      }
    };
    void checkUnreadPhoneCalls();
  }, []);

  const activePhoneCallNotificationRef = useRef(activePhoneCallNotification);
  activePhoneCallNotificationRef.current = activePhoneCallNotification;

  useEffect(() => {
    const current = activePhoneCallNotificationRef.current;
    if (!current?.id) {
      return;
    }

    void (async () => {
      const resolved = await resolvePhoneCallNotification(current);
      if (resolved) {
        setActivePhoneCallNotification(resolved);
      }
    })();
  }, [i18n.language, activePhoneCallNotification?.id]);

  useSocketListener('notification', handleNotification);
  const { isInstallable, installPWA } = usePWAContext();
  const [showPwaModal, setShowPwaModal] = useState(false);
  const { isMobileLayout } = useResponsiveLayout();

  useEffect(() => {
    // Only show popup on mobile devices; desktop users must use profile settings
    if (!isMobileLayout) return;

    const doNotRemind = localStorage.getItem('pwa_install_do_not_remind');
    if (isInstallable && !doNotRemind) {
      const timer = setTimeout(() => {
        setShowPwaModal(true);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isInstallable, isMobileLayout]);

  const handlePwaDismiss = (doNotRemind: boolean) => {
    setShowPwaModal(false);
    if (doNotRemind) {
      localStorage.setItem('pwa_install_do_not_remind', 'true');
    }
  };

  const handlePwaInstall = async () => {
    await installPWA();
    setShowPwaModal(false);
  };

  const shell = (
    <DashboardCustomizeProvider>
      <DspTrainingModalProvider>
        <DspShiftModalProvider>
          <LayoutShell
            isSidebarOpen={isSidebarOpen}
            toggleSidebar={toggleSidebar}
            isDspPortal={isDspPortal}
            isFamilyPortal={isFamilyPortal}
            isAdminPortal={isAdminPortal}
            showPwaModal={showPwaModal}
            handlePwaDismiss={handlePwaDismiss}
            handlePwaInstall={handlePwaInstall}
            activePhoneCallNotification={activePhoneCallNotification}
            phoneCallDisplay={phoneCallDisplay}
            handleClosePhoneCallModal={handleClosePhoneCallModal}
            t={t}
          >
            {children}
          </LayoutShell>
          {isAdminPortal ? <ClientChecklistJobsTray /> : null}
          {/* Mounted for every portal: handleLogout is shared, so any of the
              four logout entry points can raise this. */}
          <UnsyncedLogoutGuardModal />
        </DspShiftModalProvider>
      </DspTrainingModalProvider>
    </DashboardCustomizeProvider>
  );

  if (isFamilyPortal) {
    return <FamilyReportNoteProvider>{shell}</FamilyReportNoteProvider>;
  }

  return shell;
};

export default Layout;
