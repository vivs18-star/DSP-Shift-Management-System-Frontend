// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AnnouncementsWidget from './AnnouncementsWidget';

const navigate = vi.fn();
const usePermissionMock = vi.fn();
const useGetAnnouncementsDashboardSummaryMock = vi.fn();

vi.mock('@/helper/dateUtils', () => ({
  formatDateTime12Hour: () => 'Aug 24, 2026 2:00 PM'
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'announcements.targeted') {
        return `${params?.count ?? 0} targeted`;
      }
      const labels: Record<string, string> = {
        'announcements.title': 'Announcements',
        'announcements.subtitle': 'Recent active announcements and responses',
        'announcements.viewAll': 'View all',
        'announcements.noResponse': 'No response',
        'announcements.notOpened': 'Not opened',
        loading: 'Loading…'
      };
      return labels[key] ?? key;
    }
  })
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    ADMIN_ANNOUNCEMENTS: { path: '/admin/announcements' }
  }
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate
}));

vi.mock('@hooks/usePermission', () => ({
  default: (...args: unknown[]) => usePermissionMock(...args)
}));

vi.mock('@api/announcements', () => ({
  useGetAnnouncementsDashboardSummary: (...args: unknown[]) =>
    useGetAnnouncementsDashboardSummaryMock(...args),
  useGetAnnouncementEngagement: () => ({
    data: undefined,
    isLoading: false
  })
}));

vi.mock('../../Announcements/components/AnnouncementEngagementModal', () => ({
  default: () => null
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AnnouncementsWidget', () => {
  it('renders nothing when the user cannot view announcements', () => {
    usePermissionMock.mockReturnValue({ canView: false });
    useGetAnnouncementsDashboardSummaryMock.mockReturnValue({
      data: { rows: [] },
      isLoading: false
    });

    const { container } = render(<AnnouncementsWidget />);

    expect(container.firstChild).toBeNull();
  });

  it('renders announcement rows with clickable engagement chips', () => {
    usePermissionMock.mockReturnValue({ canView: true });
    useGetAnnouncementsDashboardSummaryMock.mockReturnValue({
      data: {
        rows: [
          {
            id: 'ann-1',
            title: 'Lunch announcement',
            priority: 'NORMAL',
            createdAt: '2026-08-24T14:00:00.000Z',
            expiresAt: null,
            targetedCount: 28,
            notOpenedCount: 10,
            noResponseCount: 12,
            reactionBreakdown: [
              { emoji: 'HEART', count: 14 },
              { emoji: 'THUMBS_UP', count: 2 }
            ]
          }
        ]
      },
      isLoading: false
    });

    render(<AnnouncementsWidget />);

    expect(screen.getByText('Lunch announcement')).toBeTruthy();
    expect(screen.getByText('14')).toBeTruthy();
    expect(screen.getByText('No response')).toBeTruthy();
    expect(screen.getByText('Not opened')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('10')).toBeTruthy();
  });

  it('navigates to the announcements page from view all', () => {
    usePermissionMock.mockReturnValue({ canView: true });
    useGetAnnouncementsDashboardSummaryMock.mockReturnValue({
      data: {
        rows: [
          {
            id: 'ann-1',
            title: 'Lunch announcement',
            priority: 'NORMAL',
            createdAt: '2026-08-24T14:00:00.000Z',
            expiresAt: null,
            targetedCount: 28,
            notOpenedCount: 0,
            noResponseCount: 0,
            reactionBreakdown: []
          }
        ]
      },
      isLoading: false
    });

    render(<AnnouncementsWidget />);

    fireEvent.click(screen.getByRole('button', { name: /view all/i }));

    expect(navigate).toHaveBeenCalled();
  });
});
