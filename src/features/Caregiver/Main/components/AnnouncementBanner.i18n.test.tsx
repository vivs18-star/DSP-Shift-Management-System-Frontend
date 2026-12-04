// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import i18n from '@/i18n';
import esDsp from '@/locales/es/dsp.json';

import AnnouncementBanner, {
  ANNOUNCEMENTS_CARD_TEST_ID,
  ANNOUNCEMENTS_SKELETON_MAX_MS,
  resetAnnouncementsSkeletonClockForTests
} from './AnnouncementBanner';

const useGetMyAnnouncementsMock = vi.fn();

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

vi.mock('@lib/Common/Icon', () => ({ default: () => null }));
vi.mock('@lib/Common/Modal', () => ({ default: () => null }));

const feed = (overrides: Record<string, unknown>) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
  ...overrides
});

const cardState = () =>
  screen.getByTestId(ANNOUNCEMENTS_CARD_TEST_ID).getAttribute('data-state');

beforeAll(async () => {
  await act(async () => {
    await i18n.changeLanguage('es');
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetAnnouncementsSkeletonClockForTests();
});

afterAll(async () => {
  await i18n.changeLanguage('en');
});

describe('AnnouncementBanner settled states in Spanish (#1039)', () => {
  it('shows the translated empty state', () => {
    useGetMyAnnouncementsMock.mockReturnValue(feed({ data: [] }));
    const { container } = render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('empty');
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText(esDsp.main.announcementsTitle)).toBeTruthy();
    expect(screen.getByText(esDsp.main.announcementsEmpty)).toBeTruthy();
  });

  it('shows the translated error state with a translated Retry', () => {
    useGetMyAnnouncementsMock.mockReturnValue(feed({ isError: true }));
    const { container } = render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('error');
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText(esDsp.main.announcementsError)).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: esDsp.main.announcementsCommentsRetry
      })
    ).toBeTruthy();
  });

  it('shows the translated slow state instead of skeletons', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(
        feed({ isLoading: true, isFetching: true })
      );
      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
      expect(screen.getByText(esDsp.main.announcementsSlow)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the translated slow state when QA forces it (#1039)', () => {
    window.history.replaceState(null, '', '/dsp/main?qaAnnouncementsState=slow');
    try {
      useGetMyAnnouncementsMock.mockReturnValue(feed({ data: [] }));
      render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      expect(screen.getByText(esDsp.main.announcementsSlow)).toBeTruthy();
      expect(
        screen.getByRole('button', {
          name: esDsp.main.announcementsCommentsRetry
        })
      ).toBeTruthy();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
