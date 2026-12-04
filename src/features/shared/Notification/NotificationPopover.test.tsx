// @vitest-environment jsdom
import type { RefObject } from 'react';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NotificationPopover from './NotificationPopover';

const navigate = vi.fn();
const reset = vi.fn().mockResolvedValue(undefined);
const loadMore = vi.fn().mockResolvedValue(undefined);
const markAllAsRead = vi.fn().mockResolvedValue({});
const markAsRead = vi.fn().mockResolvedValue({});
const syncNotifications = vi.fn().mockResolvedValue(undefined);
const resyncNotificationsForLanguageChange = vi
  .fn()
  .mockResolvedValue(undefined);
const invalidateQueries = vi.fn();
const getAccessiblePath = vi.fn();
const notifyCareChangeAckRequired = vi.fn();

let paginatedState: {
  items: Array<Record<string, unknown>>;
  total: number;
  hasMore: boolean;
  hasMoreBeyondCap: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  isError: boolean;
  loadMore: typeof loadMore;
  reset: typeof reset;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const labels: Record<string, string> = {
        title: 'Notifications',
        closeAria: 'Close notifications',
        'actions.markAllAsRead': 'Mark all as read',
        'actions.viewAll': 'View all notifications',
        'actions.seeFullList': 'See full list',
        'actions.retry': 'Try again',
        'error.loadFailedTitle': "Couldn't load notifications",
        'empty.allCaughtUpTitle': "You're all caught up",
        'empty.allCaughtUpSubtitle':
          'When something needs your attention, it will appear here.',
        'loading.more': 'Loading more notifications...',
        'loading.scrollForMore': 'Scroll for more notifications'
      };
      return labels[key] ?? key;
    },
    i18n: { language: 'en' }
  })
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    NOTIFICATIONS: { path: '/notifications' }
  }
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

vi.mock('@api/notification', () => ({
  usePaginatedNotifications: () => paginatedState
}));

vi.mock('@api/repositories/notification', () => ({
  notificationRepository: {
    markAllAsRead: (...args: unknown[]) => markAllAsRead(...args),
    markAsRead: (...args: unknown[]) => markAsRead(...args)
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
  formatDateTime12Hour: () => 'Oct 1, 2026, 9:25 AM'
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
  isRouteAccessibleForUser: () => true,
  normalizeRoutePath: (path: string) => path
}));

vi.mock('@/helper/careChangeRejection', () => ({
  notifyCareChangeAckRequired: (...args: unknown[]) =>
    notifyCareChangeAckRequired(...args)
}));

vi.mock('@/db', () => ({
  markAllNotificationsAsRead: vi.fn().mockResolvedValue(undefined),
  markNotificationsAsRead: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    getAll: vi.fn().mockResolvedValue([]),
    clearStore: vi.fn().mockResolvedValue(undefined),
    bulkAdd: vi.fn().mockResolvedValue(undefined),
    getMeta: vi.fn().mockResolvedValue(null),
    setMeta: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock('@api/tokenStorage', () => ({
  tokenStorage: {
    getAccessToken: vi.fn().mockResolvedValue('token')
  }
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('./notificationIconConfig', () => ({
  getNotificationIconConfig: () => ({
    name: 'bell',
    className: 'stroke-grey500',
    bgClass: 'bg-muted/60'
  })
}));

function setupAnchorRef(): {
  anchorRef: RefObject<HTMLButtonElement | null>;
  anchor: HTMLButtonElement;
} {
  const anchor = document.createElement('button');
  document.body.appendChild(anchor);
  const anchorRef: RefObject<HTMLButtonElement | null> = { current: anchor };
  return { anchorRef, anchor };
}

beforeEach(() => {
  paginatedState = {
    items: [],
    total: 0,
    hasMore: false,
    hasMoreBeyondCap: false,
    isLoading: false,
    isLoadingMore: false,
    isError: false,
    loadMore,
    reset
  };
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
  document.body.innerHTML = '';
});

describe('NotificationPopover', () => {
  it('renders nothing when closed', () => {
    const { anchorRef } = setupAnchorRef();
    render(
      <NotificationPopover
        open={false}
        onClose={vi.fn()}
        anchorRef={anchorRef}
      />
    );

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders the popup header actions in a portal', async () => {
    const onClose = vi.fn();
    const { anchorRef } = setupAnchorRef();

    paginatedState.items = [
      {
        id: 'n1',
        title: 'Transaction Security Alert',
        message:
          'Policy Account Report Export Greater than 2000 was triggered.',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];

    render(
      <NotificationPopover open onClose={onClose} anchorRef={anchorRef} />
    );

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: 'Notifications' })
      ).toBeTruthy();
    });

    expect(document.body.contains(screen.getByRole('dialog'))).toBe(true);
    expect(screen.getByText('Mark all as read')).toBeTruthy();
    expect(screen.getByText('Transaction Security Alert')).toBeTruthy();
    expect(
      screen.getByText(
        'Policy Account Report Export Greater than 2000 was triggered.'
      )
    ).toBeTruthy();
    expect(screen.getByText('Oct 1, 2026, 9:25 AM')).toBeTruthy();
  });

  it('shows the empty state when there are no notifications', async () => {
    const { anchorRef } = setupAnchorRef();

    render(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    await waitFor(() => {
      expect(screen.getByText("You're all caught up")).toBeTruthy();
    });
    expect(screen.queryByText('Mark all as read')).toBeNull();
  });

  it('marks all unread notifications as read', async () => {
    const { anchorRef } = setupAnchorRef();

    paginatedState.items = [
      {
        id: 'n1',
        title: 'Alert',
        message: 'Something happened',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];

    render(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    fireEvent.click(await screen.findByText('Mark all as read'));

    await waitFor(() => {
      expect(markAllAsRead).toHaveBeenCalled();
      expect(syncNotifications).toHaveBeenCalled();
      expect(reset).toHaveBeenCalled();
      expect(invalidateQueries).toHaveBeenCalled();
    });
  });

  it('navigates on notification click and closes the popup', async () => {
    const onClose = vi.fn();
    const { anchorRef } = setupAnchorRef();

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
    getAccessiblePath.mockReturnValue('/admin/action-center?actionItemId=1');

    render(
      <NotificationPopover open onClose={onClose} anchorRef={anchorRef} />
    );

    fireEvent.click(await screen.findByText('Action Center alert'));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith(
        '/admin/action-center?actionItemId=1'
      );
      expect(markAsRead).toHaveBeenCalledWith(['n1']);
    });
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    const { anchorRef } = setupAnchorRef();

    render(
      <NotificationPopover open onClose={onClose} anchorRef={anchorRef} />
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy();
    });

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes from the X button', async () => {
    const onClose = vi.fn();
    const { anchorRef } = setupAnchorRef();

    render(
      <NotificationPopover open onClose={onClose} anchorRef={anchorRef} />
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Close notifications' })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('loads notifications when the popover opens', async () => {
    const { anchorRef } = setupAnchorRef();

    render(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    await waitFor(() => {
      expect(reset).toHaveBeenCalled();
      expect(resyncNotificationsForLanguageChange).toHaveBeenCalled();
    });
  });

  it('always shows See full list, including in the empty state', async () => {
    const onClose = vi.fn();
    const { anchorRef } = setupAnchorRef();

    render(
      <NotificationPopover open onClose={onClose} anchorRef={anchorRef} />
    );

    expect(await screen.findByText("You're all caught up")).toBeTruthy();
    expect(screen.queryByText('Mark all as read')).toBeNull();

    fireEvent.click(screen.getByText('See full list'));

    expect(onClose).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/notifications');
  });

  it('shows Mark all as read only when unread notifications exist', async () => {
    const { anchorRef } = setupAnchorRef();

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

    const { rerender } = render(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    expect(await screen.findByText('Read alert')).toBeTruthy();
    expect(screen.queryByText('Mark all as read')).toBeNull();
    expect(screen.getByText('See full list')).toBeTruthy();

    paginatedState.items = [
      {
        id: 'n2',
        title: 'Unread alert',
        message: 'Needs attention',
        status: 'UNREAD',
        createdAt: '2026-10-01T09:25:00.000Z'
      }
    ];

    rerender(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    expect(await screen.findByText('Unread alert')).toBeTruthy();
    expect(screen.getByText('Mark all as read')).toBeTruthy();
    expect(screen.getByText('See full list')).toBeTruthy();
  });

  it('shows an error with Try again instead of skeletons when loading failed', async () => {
    const { anchorRef } = setupAnchorRef();
    paginatedState.isError = true;

    render(
      <NotificationPopover open onClose={vi.fn()} anchorRef={anchorRef} />
    );

    expect(await screen.findByText("Couldn't load notifications")).toBeTruthy();
    expect(document.querySelector('.animate-pulse')).toBeNull();
    expect(screen.queryByText("You're all caught up")).toBeNull();
    expect(screen.getByText('See full list')).toBeTruthy();

    reset.mockClear();
    fireEvent.click(screen.getByText('Try again'));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
