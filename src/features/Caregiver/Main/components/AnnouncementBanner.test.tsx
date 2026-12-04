// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AnnouncementBanner, {
  ANNOUNCEMENTS_CARD_TEST_ID,
  ANNOUNCEMENTS_QA_LOADING_SKELETON_MS,
  ANNOUNCEMENTS_QA_SLOW_RELEASE_MS,
  ANNOUNCEMENTS_SKELETON_MAX_MS,
  resetAnnouncementsSkeletonClockForTests
} from './AnnouncementBanner';

const cardState = () =>
  screen.getByTestId(ANNOUNCEMENTS_CARD_TEST_ID).getAttribute('data-state');

const useGetMyAnnouncementsMock = vi.fn();

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({
    t: (key: string, params?: { defaultValue?: string }) =>
      params?.defaultValue ?? key
  })
}));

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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetAnnouncementsSkeletonClockForTests();
});

describe('AnnouncementBanner loading states (#968)', () => {
  it('shows skeleton tiles only while the feed is genuinely loading', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
      refetch: vi.fn()
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(3);
  });

  it('shows the real Announcements header, not a grey title bar, while loading (#1070)', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
      refetch: vi.fn()
    });
    render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('loading');
    expect(
      screen.getByRole('heading', { name: 'main.announcementsTitle' })
    ).toBeTruthy();
    expect(
      screen.getByText('Latest updates and important notices.')
    ).toBeTruthy();
  });

  it('replaces the skeleton with an error and retry when the feed fails', () => {
    const refetch = vi.fn();
    useGetMyAnnouncementsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
      refetch
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText('Could not load announcements.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state when there are no announcements', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(
      screen.getByText('No announcements right now. Check back later.')
    ).toBeTruthy();
  });

  it('treats a settled feed with null data as empty, not loading (#1025)', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(
      screen.getByText('No announcements right now. Check back later.')
    ).toBeTruthy();
  });

  it('leaves the skeleton for a titled retry state when loading takes too long (#1039)', () => {
    vi.useFakeTimers();
    try {
      const refetch = vi.fn();
      useGetMyAnnouncementsMock.mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
        isFetching: true,
        refetch
      });
      const { container } = render(<AnnouncementBanner embedded />);
      expect(container.querySelectorAll('.animate-pulse').length).toBe(3);

      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });

      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
      expect(screen.getByText('main.announcementsTitle')).toBeTruthy();
      expect(
        screen.getByText('Announcements are taking longer than usual.')
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(refetch).toHaveBeenCalledTimes(1);
      // Retry must not cancel the load still in flight and start over (#1055).
      expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the error state, not skeletons, when a load errors while flagged loading', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: true,
      isFetching: true,
      refetch: vi.fn()
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText('Could not load announcements.')).toBeTruthy();
  });

  it('renders announcement cards when the feed has data', () => {
    const originalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      useGetMyAnnouncementsMock.mockReturnValue({
        data: [
          {
            id: 'a1',
            orgId: 'o1',
            title: 'Staff meeting Friday',
            body: 'Join us in the break room.',
            priority: 'NORMAL',
            targetAllUsers: true,
            requireAcknowledgement: false,
            openedAt: '2026-01-01T00:00:00.000Z',
            acknowledgedAt: null,
            myReaction: null,
            reactionBreakdown: [],
            commentCount: 0,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z'
          }
        ],
        isLoading: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn()
      });
      const { container } = render(<AnnouncementBanner embedded />);
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
      expect(screen.getByText('Staff meeting Friday')).toBeTruthy();
      expect(
        screen.queryByText('No announcements right now. Check back later.')
      ).toBeNull();
    } finally {
      globalThis.ResizeObserver = originalResizeObserver;
    }
  });
});

describe('AnnouncementBanner QA override (#1025)', () => {
  const populatedFeed = () => ({
    data: [
      {
        id: 'a1',
        orgId: 'o1',
        title: 'Staff meeting Friday',
        body: 'Join us in the break room.',
        priority: 'NORMAL',
        targetAllUsers: true,
        requireAcknowledgement: false,
        openedAt: '2026-01-01T00:00:00.000Z',
        acknowledgedAt: null,
        myReaction: null,
        reactionBreakdown: [],
        commentCount: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      }
    ],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn()
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('forces the empty state with ?qaAnnouncementsState=empty', () => {
    window.history.replaceState(
      null,
      '',
      '/dsp/main?qaAnnouncementsState=empty'
    );
    useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(
      screen.getByText('No announcements right now. Check back later.')
    ).toBeTruthy();
    expect(screen.queryByText('Staff meeting Friday')).toBeNull();
  });

  it('forces the empty state with the short ?qaAnnouncements=empty alias (#1033)', () => {
    window.history.replaceState(null, '', '/dsp/main?qaAnnouncements=empty');
    useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(
      screen.getByText('No announcements right now. Check back later.')
    ).toBeTruthy();
    expect(screen.queryByText('Staff meeting Friday')).toBeNull();
  });

  it('forces the empty state with the bare ?announcements=empty spelling (#1036)', () => {
    window.history.replaceState(null, '', '/dsp/main?announcements=empty');
    // Even while the real feed is still in flight, the forced state wins.
    useGetMyAnnouncementsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
      refetch: vi.fn()
    });
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText('main.announcementsTitle')).toBeTruthy();
    expect(
      screen.getByText('No announcements right now. Check back later.')
    ).toBeTruthy();
  });

  it('forces the error state with ?qaAnnouncementsState=error', () => {
    window.history.replaceState(
      null,
      '',
      '/dsp/main?qaAnnouncementsState=error'
    );
    useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
    const { container } = render(<AnnouncementBanner embedded />);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByText('Could not load announcements.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByText('Staff meeting Friday')).toBeNull();
  });

  it('forces the slow state with Retry via ?qaAnnouncementsState=slow (#1039)', () => {
    window.history.replaceState(null, '', '/dsp/main?qaAnnouncementsState=slow');
    const feed = populatedFeed();
    useGetMyAnnouncementsMock.mockReturnValue(feed);
    const { container } = render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('slow');
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(
      screen.getByText('Announcements are taking longer than usual.')
    ).toBeTruthy();
    expect(screen.queryByText('Staff meeting Friday')).toBeNull();
  });

  it('lets the real feed through on Retry from the forced slow state (#1055)', () => {
    const originalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      window.history.replaceState(
        null,
        '',
        '/dsp/main?qaAnnouncementsState=slow'
      );
      const feed = populatedFeed();
      useGetMyAnnouncementsMock.mockReturnValue(feed);
      render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(feed.refetch).toHaveBeenCalledTimes(1);
      expect(cardState()).toBe('content');
      expect(screen.getByText('Staff meeting Friday')).toBeTruthy();
    } finally {
      globalThis.ResizeObserver = originalResizeObserver;
    }
  });

  it('settles the forced slow state on the real announcements, never resting on slow (#1055)', () => {
    vi.useFakeTimers();
    const originalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      window.history.replaceState(null, '', '/dsp/main?qaAnnouncements=slow');
      useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
      render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_QA_SLOW_RELEASE_MS);
      });
      expect(cardState()).toBe('content');
      expect(screen.getByText('Staff meeting Friday')).toBeTruthy();
      expect(
        screen.queryByText('Announcements are taking longer than usual.')
      ).toBeNull();
    } finally {
      globalThis.ResizeObserver = originalResizeObserver;
      vi.useRealTimers();
    }
  });

  it('forces a never-settling load with ?qaAnnouncements=loading, which turns slow (#1039)', () => {
    vi.useFakeTimers();
    try {
      window.history.replaceState(null, '', '/dsp/main?qaAnnouncements=loading');
      useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(3);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    '/dsp/main?qaAnnouncementsState=loading',
    '/dsp/main?qaAnnouncements=loading',
    '/dsp/main?announcements=loading'
  ])(
    'leaves the forced skeletons for the slow state quickly with %s (#1070)',
    (url) => {
      vi.useFakeTimers();
      try {
        window.history.replaceState(null, '', url);
        const feed = populatedFeed();
        useGetMyAnnouncementsMock.mockReturnValue(feed);
        const { container } = render(<AnnouncementBanner embedded />);
        expect(cardState()).toBe('loading');
        act(() => {
          vi.advanceTimersByTime(ANNOUNCEMENTS_QA_LOADING_SKELETON_MS);
        });
        expect(cardState()).toBe('slow');
        expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
        expect(
          screen.getByText('Announcements are taking longer than usual.')
        ).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(feed.refetch).toHaveBeenCalledWith({ cancelRefetch: false });
        // Still slow afterwards: the forced load never settles.
        act(() => {
          vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS * 4);
        });
        expect(cardState()).toBe('slow');
      } finally {
        vi.useRealTimers();
      }
    }
  );

  it('does not bring the forced skeletons back when the dashboard remounts (#1070)', () => {
    vi.useFakeTimers();
    try {
      window.history.replaceState(
        null,
        '',
        '/dsp/main?qaAnnouncementsState=loading'
      );
      useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
      const first = render(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_QA_LOADING_SKELETON_MS);
      });
      expect(cardState()).toBe('slow');
      first.unmount();

      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('forced loading turns slow even when the real feed is still pending (#1070)', () => {
    vi.useFakeTimers();
    try {
      window.history.replaceState(
        null,
        '',
        '/dsp/main?qaAnnouncementsState=loading'
      );
      useGetMyAnnouncementsMock.mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
        isFetching: true,
        refetch: vi.fn()
      });
      render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_QA_LOADING_SKELETON_MS);
      });
      expect(cardState()).toBe('slow');
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads the forced state from localStorage when the URL has none (#1039)', () => {
    window.localStorage.setItem('qaAnnouncementsState', 'error');
    try {
      useGetMyAnnouncementsMock.mockReturnValue(populatedFeed());
      render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('error');
      expect(screen.getByText('Could not load announcements.')).toBeTruthy();
    } finally {
      window.localStorage.removeItem('qaAnnouncementsState');
    }
  });
});

describe('AnnouncementBanner settled data-state (#1039)', () => {
  const feed = (overrides: Record<string, unknown>) => ({
    data: undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...overrides
  });

  it('marks the card as loading only while the first load is in flight', () => {
    useGetMyAnnouncementsMock.mockReturnValue(
      feed({ isLoading: true, isFetching: true })
    );
    render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('loading');
  });

  it.each([
    ['error', feed({ isError: true })],
    ['error', feed({ isLoading: true, isError: true, isFetching: true })],
    ['empty', feed({ data: [] })],
    ['empty', feed({ data: null })]
  ])('settles as %s with no skeletons', (state, value) => {
    useGetMyAnnouncementsMock.mockReturnValue(value);
    const { container } = render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe(state);
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
  });

  it('moves from loading to slow, then to empty once the feed resolves', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(
        feed({ isLoading: true, isFetching: true })
      );
      const { container, rerender } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');

      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);

      useGetMyAnnouncementsMock.mockReturnValue(feed({ data: [] }));
      rerender(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('empty');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('swaps the slow state for the announcements once a late feed arrives (#1055)', () => {
    vi.useFakeTimers();
    const originalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      useGetMyAnnouncementsMock.mockReturnValue(
        feed({ isLoading: true, isFetching: true })
      );
      const { rerender } = render(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      expect(cardState()).toBe('slow');

      useGetMyAnnouncementsMock.mockReturnValue(
        feed({
          data: [
            {
              id: 'a1',
              orgId: 'o1',
              title: 'Staff meeting Friday',
              body: 'Join us in the break room.',
              priority: 'NORMAL',
              targetAllUsers: true,
              openedAt: '2026-01-01T00:00:00.000Z',
              myReaction: null,
              reactionBreakdown: [],
              commentCount: 0,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z'
            }
          ]
        })
      );
      rerender(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('content');
      expect(screen.getByText('Staff meeting Friday')).toBeTruthy();
    } finally {
      globalThis.ResizeObserver = originalResizeObserver;
      vi.useRealTimers();
    }
  });

  it('moves from loading to error when the request fails after its retry', () => {
    useGetMyAnnouncementsMock.mockReturnValue(
      feed({ isLoading: true, isFetching: true })
    );
    const { container, rerender } = render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('loading');

    useGetMyAnnouncementsMock.mockReturnValue(feed({ isError: true }));
    rerender(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('error');
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    expect(screen.getByRole('alert').textContent).toBe(
      'Could not load announcements.'
    );
  });
});

describe('AnnouncementBanner crash containment (#1070)', () => {
  it('settles into the error state with Retry when the card throws, and Retry remounts it', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      useGetMyAnnouncementsMock.mockImplementation(() => {
        throw new Error('feed hook crashed');
      });
      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('error');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
      expect(
        screen.getByRole('heading', { name: 'main.announcementsTitle' })
      ).toBeTruthy();
      expect(screen.getByText('Could not load announcements.')).toBeTruthy();

      useGetMyAnnouncementsMock.mockImplementation(() => ({
        data: [],
        isLoading: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn()
      }));
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(cardState()).toBe('empty');
    } finally {
      consoleError.mockRestore();
    }
  });

  it('ignores malformed entries in the feed instead of crashing', () => {
    useGetMyAnnouncementsMock.mockReturnValue({
      data: [null, 'oops', undefined],
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });
    render(<AnnouncementBanner embedded />);
    expect(cardState()).toBe('empty');
  });
});

describe('AnnouncementBanner skeleton budget across remounts (#1055)', () => {
  const pendingFeed = () => ({
    data: undefined,
    isLoading: true,
    isError: false,
    isFetching: true,
    refetch: vi.fn()
  });

  it('does not restart the skeleton budget when the dashboard remounts', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      const first = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS / 2);
      });
      // e.g. "Go To Dashboard" from the 404 page mounts the page again.
      first.unmount();

      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS / 2);
      });
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows no skeleton at all on a remount after the budget ran out', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      const first = render(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      expect(cardState()).toBe('slow');
      first.unmount();

      const { container } = render(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives a new load a fresh budget once the previous one settled', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      const { rerender } = render(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS);
      });
      useGetMyAnnouncementsMock.mockReturnValue({
        ...pendingFeed(),
        data: [],
        isLoading: false,
        isFetching: false
      });
      rerender(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('empty');

      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      rerender(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('loading');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the spent budget when a load flaps idle and pending without answering (#1070)', () => {
    vi.useFakeTimers();
    try {
      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      const { container, rerender } = render(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS / 2);
      });
      // Paused (offline / unfocused): no longer fetching, but nothing came back.
      useGetMyAnnouncementsMock.mockReturnValue({
        ...pendingFeed(),
        isLoading: false,
        isFetching: false
      });
      rerender(<AnnouncementBanner embedded />);
      act(() => {
        vi.advanceTimersByTime(ANNOUNCEMENTS_SKELETON_MAX_MS / 2);
      });

      // The fetch resumes, still unanswered: no fresh round of grey tiles.
      useGetMyAnnouncementsMock.mockReturnValue(pendingFeed());
      rerender(<AnnouncementBanner embedded />);
      expect(cardState()).toBe('slow');
      expect(container.querySelectorAll('.animate-pulse').length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
