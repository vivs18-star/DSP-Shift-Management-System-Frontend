// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Notification from './index';

const navigate = vi.fn();
const reset = vi.fn().mockResolvedValue(undefined);
const loadMore = vi.fn().mockResolvedValue(undefined);
const markAllAsRead = vi.fn().mockResolvedValue({});
const markAsRead = vi.fn().mockResolvedValue({});
const markAllAsCleared = vi.fn().mockResolvedValue({});
const syncNotifications = vi.fn().mockResolvedValue(undefined);
const resyncNotificationsForLanguageChange = vi
  .fn()
  .mockResolvedValue(undefined);
const invalidateQueries = vi.fn();
const getAccessiblePath = vi.fn();
const markNotificationsAsRead = vi.fn().mockResolvedValue(undefined);
const markAllNotificationsAsRead = vi.fn().mockResolvedValue(undefined);
const resetNotifications = vi.fn().mockResolvedValue(undefined);

let paginatedState: {
  items: Array<Record<string, unknown>>;
  total: number;
  hasMore: boolean;
  hasMoreBeyondCap: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  loadMore: typeof loadMore;
  reset: typeof reset;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      const labels: Record<string, string> = {
        'filters.all': 'All',
        'filters.unread': 'Unread',
        showingCount: `Showing ${params?.count ?? 0} of ${params?.total ?? 0}`,
        clearAll: 'Clear All',
        'actions.markAsRead': 'Mark as read',
        'actions.markAllAsRead': 'Mark all as read',
        'badge.new': 'New',
        'empty.allCaughtUpTitle': "You're all caught up",
        'empty.allCaughtUpSubtitle':
          'When something needs your attention, it will appear here.',
        'empty.noUnreadTitle': 'No unread notifications',
        'empty.noUnreadSubtitle':
          'Switch to All to see your notification history.',
        'loading.more': 'Loading more notifications...',
        'loading.scrollForMore': 'Scroll for more notifications',
        endOfList: 'No more notifications',
        'eventGroups.title': 'Notification Types',
        'eventGroups.viewNotifications': 'View notifications →',
        'eventGroups.viewingNotifications': 'Viewing notifications',
        'eventGroups.viewingBucket': `Showing: ${params?.type ?? ''}`,
        'eventGroups.clearBucket': 'Show all types',
        'eventGroups.empty': 'No notification types to show yet.',
        'eventGroups.unreadChip': `${params?.count ?? 0} Unread`,
        'eventGroups.columns.type': 'Notification Type',
        'eventGroups.columns.count': 'Notifications',
        'eventGroups.columns.unread': 'Unread',
        'eventGroups.columns.mostRecent': 'Most Recent',
        'eventGroups.columns.action': 'Action',
        'eventGroups.types.ACTION_CENTER_UPDATE': 'Action Center',
        'eventGroups.types.SHIFT_TIME_OVERLAP': 'Shift Time Overlap'
      };
      return labels[key] ?? key;
    },
    i18n: { language: 'en' }
  })
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
  useLocation: () => ({ pathname: '/notifications' }),
  matchPath: () => ({ pathname: '/notifications' })
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () => ({
    role: { slug: 'ADMIN' },
    permissions: []
  })
}));

vi.mock('@hooks/usePermission', () => ({
  default: () => ({ canView: true })
}));

vi.mock('@hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobileLayout: false })
}));

const refetchEventGroups = vi.fn().mockResolvedValue(undefined);
let eventGroupState: {
  data: Array<{
    id: string;
    total: number;
    unread: number;
    mostRecentAt: string | null;
  }>;
  isLoading: boolean;
  isFetching: boolean;
  refetch: typeof refetchEventGroups;
};

let globalUnreadCountState = 0;

vi.mock('@api/notification', () => ({
  usePaginatedNotifications: () => paginatedState,
  useNotificationEventGroupSummaries: () => eventGroupState,
  useUnreadNotificationCount: () => ({ data: globalUnreadCountState })
}));

vi.mock('@api/repositories/notification', () => ({
  notificationRepository: {
    markAllAsRead: (...args: unknown[]) => markAllAsRead(...args),
    markAsRead: (...args: unknown[]) => markAsRead(...args),
    markAllAsCleared: (...args: unknown[]) => markAllAsCleared(...args)
  }
}));

vi.mock('@api/utils/syncNotifications', () => ({
  syncNotifications: (...args: unknown[]) => syncNotifications(...args),
  resyncNotificationsForLanguageChange: (...args: unknown[]) =>
    resyncNotificationsForLanguageChange(...args)
}));

vi.mock('@api/QueryProvider', () => ({
  queryClient: {
    invalidateQueries: (...args: unknown[]) => invalidateQueries(...args)
  }
}));

vi.mock('@helper/dateUtils', () => ({
  formatDateTime12Hour: () => 'Oct 1, 2026, 9:25 AM',
  formatDateShort: () => '10/14/2026'
}));

vi.mock('@lib/Common/Skeleton', () => ({
  default: ({ className }: { className?: string }) => (
    <div data-testid="skeleton" className={className} />
  )
}));

vi.mock('@helper/notificationFormat', () => ({
  formatNotificationForDisplay: (notification: {
    title?: string;
    message?: string;
  }) => ({
    title: notification.title ?? 'Notification',
    message: notification.message ?? ''
  })
}));

vi.mock('@helper/notificationClickPath', () => ({
  getNotificationClickPath: (...args: unknown[]) => getAccessiblePath(...args),
  getBlackoutTimesFallbackPath: () => null
}));

vi.mock('@config/routeAccess', () => ({
  getDefaultRouteForUser: () => '/admin/dashboard',
  isRouteAccessibleForUser: () => true,
  normalizeRoutePath: (path: string) => path
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    NOTIFICATIONS: { path: '/notifications', headerName: 'Notifications' }
  }
}));

vi.mock('@/helper/careChangeRejection', () => ({
  notifyCareChangeAckRequired: vi.fn()
}));

vi.mock('@/db', () => ({
  markAllNotificationsAsRead: (...args: unknown[]) =>
    markAllNotificationsAsRead(...args),
  markNotificationsAsRead: (...args: unknown[]) =>
    markNotificationsAsRead(...args),
  resetNotifications: (...args: unknown[]) => resetNotifications(...args)
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    setMeta: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock('@api/tokenStorage', () => ({
  tokenStorage: {
    getAccessToken: vi.fn().mockResolvedValue('token')
  }
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name, onClick }: { name: string; onClick?: () => void }) => (
    <button type="button" data-testid={`icon-${name}`} onClick={onClick}>
      {name}
    </button>
  )
}));

vi.mock('@lib/Common/Button', () => ({
  default: ({
    children,
    onClick,
    isDisabled
  }: {
    children: React.ReactNode;
    onClick?: (event: React.MouseEvent) => void;
    isDisabled?: boolean;
  }) => (
    <button type="button" disabled={isDisabled} onClick={onClick}>
      {children}
    </button>
  )
}));

vi.mock('./notificationIconConfig', () => ({
  getNotificationIconConfig: () => ({
    name: 'bell',
    className: 'stroke-grey500',
    bgClass: 'bg-muted/60'
  })
}));

beforeEach(() => {
  paginatedState = {
    items: [],
    total: 0,
    hasMore: false,
    hasMoreBeyondCap: false,
    isLoading: false,
    isLoadingMore: false,
    loadMore,
    reset
  };
  eventGroupState = {
    data: [],
    isLoading: false,
    isFetching: false,
    refetch: refetchEventGroups
  };
  globalUnreadCountState = 0;
  getAccessiblePath.mockReturnValue('/admin/action-center');
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: true
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Notification full page', () => {
  it('renders notification rows with timestamps', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Transaction Security Alert',
        message: 'Policy export was triggered.',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    expect(await screen.findByText('Transaction Security Alert')).toBeTruthy();
    expect(screen.getByText('Policy export was triggered.')).toBeTruthy();
    expect(screen.getAllByText('Oct 1, 2026, 9:25 AM').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('Showing 1 of 1')).toBeTruthy();
  });

  it('filters to unread notifications only', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Unread alert',
        message: 'Needs attention',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      },
      {
        id: 'n2',
        title: 'Read alert',
        message: 'Already seen',
        status: 'READ',
        createdAt: '2026-10-01T08:25:00.000Z'
      }
    ];
    paginatedState.total = 2;

    render(<Notification />);

    expect(await screen.findByText('Unread alert')).toBeTruthy();
    expect(screen.getByText('Read alert')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Unread/i })[0]);

    expect(screen.getByText('Unread alert')).toBeTruthy();
    expect(screen.queryByText('Read alert')).toBeNull();
    expect(screen.getByText('Showing 1 of 2')).toBeTruthy();
  });

  it('marks a single notification as read from the row action', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Unread alert',
        message: 'Needs attention',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    fireEvent.click(
      (await screen.findAllByRole('button', { name: 'Mark as read' }))[0]
    );

    await waitFor(() => {
      expect(markAsRead).toHaveBeenCalledWith(['n1']);
      expect(syncNotifications).toHaveBeenCalled();
      expect(reset).toHaveBeenCalled();
    });
  });

  it('marks all unread notifications as read', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Unread alert',
        message: 'Needs attention',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;
    globalUnreadCountState = 1;

    render(<Notification />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark all as read' })
    );

    await waitFor(() => {
      expect(markAllAsRead).toHaveBeenCalled();
      expect(syncNotifications).toHaveBeenCalled();
      expect(invalidateQueries).toHaveBeenCalled();
      expect(reset).toHaveBeenCalled();
    });
  });

  it('hides Mark all as read when there are no unread items', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Read alert',
        message: 'Already seen',
        status: 'READ',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    expect(await screen.findByText('Read alert')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Mark all as read' })
    ).toBeNull();
  });

  it('clears all notifications', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Alert',
        message: 'Something happened',
        status: 'READ',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    fireEvent.click(await screen.findByRole('button', { name: 'Clear All' }));

    await waitFor(() => {
      expect(markAllAsCleared).toHaveBeenCalled();
      expect(resetNotifications).toHaveBeenCalledWith([]);
      expect(reset).toHaveBeenCalled();
    });
  });

  it('navigates and marks read when a clickable notification is opened', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Action Center alert',
        message: 'Review this item',
        status: 'UNREAD',
        event: 'ACTION_CENTER_UPDATE',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;
    getAccessiblePath.mockReturnValue('/admin/action-center?actionItemId=1');

    render(<Notification />);

    fireEvent.click(await screen.findByText('Action Center alert'));

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(
        '/admin/action-center?actionItemId=1'
      );
      expect(markAsRead).toHaveBeenCalledWith(['n1']);
    });
  });

  it('shows empty state when there are no notifications', async () => {
    render(<Notification />);

    expect(await screen.findByText("You're all caught up")).toBeTruthy();
  });

  it('renders notification type buckets and toggles a selected bucket', async () => {
    eventGroupState.data = [
      {
        id: 'ACTION_CENTER_UPDATE',
        total: 5,
        unread: 2,
        mostRecentAt: '2026-10-14T10:00:00.000Z'
      },
      {
        id: 'SHIFT_TIME_OVERLAP',
        total: 1,
        unread: 0,
        mostRecentAt: '2026-10-13T10:00:00.000Z'
      }
    ];
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Clock-Out Time Change Request',
        message: 'A new Action Center alert is available for review.',
        status: 'UNREAD',
        event: 'ACTION_CENTER_UPDATE',
        createdAt: '2026-10-14T10:00:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    expect(await screen.findByText('Notification Types')).toBeTruthy();
    expect(screen.getByText('Action Center')).toBeTruthy();
    expect(screen.getByText('Shift Time Overlap')).toBeTruthy();
    expect(screen.getByText('2 Unread')).toBeTruthy();

    fireEvent.click(screen.getByText('Action Center'));

    expect(await screen.findByText('Showing: Action Center')).toBeTruthy();
    expect(screen.getByText('Show all types')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Show all types' }));

    await waitFor(() => {
      expect(screen.queryByText('Showing: Action Center')).toBeNull();
    });
  });

  it('shows unread-empty state when filtering unread with none left', async () => {
    paginatedState.items = [
      {
        id: 'n1',
        title: 'Read alert',
        message: 'Already seen',
        status: 'READ',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];
    paginatedState.total = 1;

    render(<Notification />);

    fireEvent.click(screen.getAllByRole('button', { name: /Unread/i })[0]);

    expect(screen.getByText('No unread notifications')).toBeTruthy();
    expect(
      screen.getByText('Switch to All to see your notification history.')
    ).toBeTruthy();
  });

  it('loads the full page list on mount', async () => {
    render(<Notification />);

    await waitFor(() => {
      expect(reset).toHaveBeenCalled();
      expect(resyncNotificationsForLanguageChange).toHaveBeenCalled();
    });
  });
});
