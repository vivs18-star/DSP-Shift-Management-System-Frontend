// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ANNOUNCEMENTS_CARD_TEST_ID } from './components/AnnouncementBanner';

import Main, { SHIFT_STATUS_ERROR_TEST_ID } from './index';

const useGetMyAnnouncementsMock = vi.fn();

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({
    t: (key: string, params?: { defaultValue?: string }) =>
      params?.defaultValue ?? key
  })
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));

vi.mock('@api/announcements', () => ({
  useGetMyAnnouncements: () => useGetMyAnnouncementsMock(),
  useGetAnnouncementComments: () => ({ data: [], isLoading: false }),
  useMarkAnnouncementOpened: () => ({ mutate: vi.fn() }),
  useReactToAnnouncement: () => ({ mutate: vi.fn() }),
  useRemoveAnnouncementReaction: () => ({ mutate: vi.fn() })
}));

vi.mock(
  '@features/admin/Announcements/hooks/useAnnouncementImageUrl',
  () => ({ useAnnouncementImageUrl: () => ({ url: undefined }) })
);

vi.mock('@features/Caregiver/shared/DspShiftModalProvider', () => ({
  useDspShiftModal: () => ({ openCreateShift: vi.fn() })
}));

const clockInBusyState: Record<string, unknown> = {};
const retryShiftStatusMock = vi.fn();

vi.mock('@features/Caregiver/shared/useDspClockInBusy', () => ({
  useDspClockInBusy: () => ({
    activeShift: null,
    canClockIntoAnotherClient: false,
    localVisits: [],
    isClockInBusy: false,
    isLocationGating: false,
    isShiftStatusLoading: false,
    shiftStatusError: false,
    retryShiftStatus: retryShiftStatusMock,
    ...clockInBusyState
  })
}));

vi.mock('@hooks/useOfflineFormSync', () => ({
  useOfflineSync: () => ({
    isOnline: false,
    triggerSync: vi.fn(),
    isSyncing: false
  })
}));

vi.mock('../Dashboard/components/DashboardHero', () => ({
  default: () => <div data-testid="dashboard-hero" />
}));

vi.mock('../MyShift/myShiftHubUtils', () => ({
  getShiftId: () => null
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: { DSP_CURRENT_SHIFT: { path: '/dsp/current-shift' } }
}));

vi.mock('@lib/Common/Button', () => ({
  default: ({ title, onClick }: { title?: string; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {title}
    </button>
  )
}));

vi.mock('@lib/Common/Icon', () => ({ default: () => null }));
vi.mock('@lib/Common/Modal', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  for (const key of Object.keys(clockInBusyState)) delete clockInBusyState[key];
});

const emptyFeed = () =>
  useGetMyAnnouncementsMock.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn()
  });

describe('/dsp/main shift status error (#1122)', () => {
  it('shows no shift status error by default', () => {
    emptyFeed();
    render(<Main />);
    expect(screen.queryByTestId(SHIFT_STATUS_ERROR_TEST_ID)).toBeNull();
  });

  it('keeps Clock In and offers Retry when the shift status check failed', () => {
    emptyFeed();
    clockInBusyState.shiftStatusError = true;
    render(<Main />);
    expect(screen.getByRole('button', { name: 'myShift.clockIn' })).toBeTruthy();
    expect(screen.getByTestId(SHIFT_STATUS_ERROR_TEST_ID)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retryShiftStatusMock).toHaveBeenCalledTimes(1);
  });
});

describe('/dsp/main page (#1070)', () => {
  it('keeps Clock In and the announcements card on screen when the feed throws', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      useGetMyAnnouncementsMock.mockImplementation(() => {
        throw new Error('announcements feed crashed');
      });
      render(<Main />);
      expect(screen.getByRole('button', { name: 'myShift.clockIn' })).toBeTruthy();
      expect(screen.getByTestId('dashboard-hero')).toBeTruthy();
      expect(
        screen
          .getByTestId(ANNOUNCEMENTS_CARD_TEST_ID)
          .getAttribute('data-state')
      ).toBe('error');
    } finally {
      consoleError.mockRestore();
    }
  });

  it('renders Clock In and the announcements content when the feed answers', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });
    render(<Main />);
    expect(screen.getByRole('button', { name: 'myShift.clockIn' })).toBeTruthy();
    expect(
      screen.getByTestId(ANNOUNCEMENTS_CARD_TEST_ID).getAttribute('data-state')
    ).toBe('empty');
  });
});
