// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NotificationTypeGroupsTable, {
  NOTIFICATION_BUCKET_PAGE_SIZE
} from './NotificationTypeGroupsTable';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'eventGroups.loadMoreTypes') {
        return `Load more types (${params?.remaining ?? 0} remaining)`;
      }
      if (key.startsWith('eventGroups.types.')) {
        return key.replace('eventGroups.types.', '');
      }
      const labels: Record<string, string> = {
        'eventGroups.title': 'Notification Types',
        'eventGroups.viewNotifications': 'View notifications →',
        'eventGroups.columns.type': 'Notification Type',
        'eventGroups.columns.count': 'Notifications',
        'eventGroups.columns.unread': 'Unread',
        'eventGroups.columns.mostRecent': 'Most Recent',
        'eventGroups.columns.action': 'Action'
      };
      return labels[key] ?? key;
    }
  })
}));

vi.mock('@helper/dateUtils', () => ({
  formatDateShort: () => '10/15/2026'
}));

vi.mock('@lib/Common/Skeleton', () => ({
  default: () => <div data-testid="skeleton" />
}));

afterEach(() => {
  cleanup();
});

describe('NotificationTypeGroupsTable', () => {
  it('shows only the first page of buckets and load more when needed', () => {
    const rows = Array.from({ length: 7 }, (_, index) => ({
      id: `TYPE_${index}`,
      total: index + 1,
      unread: 0,
      mostRecentAt: '2026-10-15T10:00:00.000Z'
    }));

    render(
      <NotificationTypeGroupsTable
        rows={rows}
        selectedGroup={null}
        onSelectGroup={() => undefined}
      />
    );

    expect(screen.getByText('TYPE_0')).toBeTruthy();
    expect(screen.getByText('TYPE_4')).toBeTruthy();
    expect(screen.queryByText('TYPE_5')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Load more types (2 remaining)' })
    ).toBeTruthy();
  });

  it('reveals more buckets when load more is clicked', () => {
    const rows = Array.from({ length: 7 }, (_, index) => ({
      id: `TYPE_${index}`,
      total: 1,
      unread: 0,
      mostRecentAt: null
    }));

    render(
      <NotificationTypeGroupsTable
        rows={rows}
        selectedGroup={null}
        onSelectGroup={() => undefined}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Load more types (2 remaining)' })
    );

    expect(screen.getByText('TYPE_5')).toBeTruthy();
    expect(screen.getByText('TYPE_6')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Load more types/i })
    ).toBeNull();
  });

  it('does not show load more when bucket count is within page size', () => {
    const rows = Array.from({ length: NOTIFICATION_BUCKET_PAGE_SIZE }, (_, i) => ({
      id: `TYPE_${i}`,
      total: 1,
      unread: 0,
      mostRecentAt: null
    }));

    render(
      <NotificationTypeGroupsTable
        rows={rows}
        selectedGroup={null}
        onSelectGroup={() => undefined}
      />
    );

    expect(screen.queryByRole('button', { name: /Load more types/i })).toBeNull();
  });
});
