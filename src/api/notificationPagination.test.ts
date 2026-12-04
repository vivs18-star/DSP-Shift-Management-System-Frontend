// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getAllNotifications = vi.fn();

vi.mock('@/db', () => ({
  getAllNotifications: vi.fn().mockResolvedValue([])
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    getMeta: vi.fn().mockResolvedValue(null),
    setMeta: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock('@api/tokenStorage', () => ({
  tokenStorage: {
    getAccessToken: vi.fn().mockResolvedValue('token')
  }
}));

vi.mock('@api/repositories/notification', () => ({
  notificationRepository: {
    getAllNotifications: (...args: unknown[]) => getAllNotifications(...args)
  }
}));

const reactQueryOptions: Array<Record<string, unknown>> = [];

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: Record<string, unknown>) => {
    reactQueryOptions.push(options);
    return { data: undefined };
  }
}));

vi.mock('.', () => ({
  useQuery: () => ({ data: undefined })
}));

import {
  parseNotificationsPage,
  resolveHasUnreadNotifications,
  usePaginatedNotifications,
  useUnreadNotificationCount
} from './notification';

describe('useUnreadNotificationCount', () => {
  it('fetches on mount instead of treating a seeded 0 as fresh data', () => {
    reactQueryOptions.length = 0;
    renderHook(() => useUnreadNotificationCount());

    const options = reactQueryOptions.at(-1);
    expect(options).toBeDefined();
    expect(options).not.toHaveProperty('initialData');
    expect(options?.placeholderData).toBe(0);
  });
});

describe('resolveHasUnreadNotifications', () => {
  const localUnread = [{ status: 'READ' }, { status: 'UNREAD' }];

  it('uses the server unread count when it loaded', () => {
    expect(
      resolveHasUnreadNotifications({
        online: true,
        unreadCount: 3,
        unreadCountFailed: false,
        localNotifications: []
      })
    ).toBe(true);
    expect(
      resolveHasUnreadNotifications({
        online: true,
        unreadCount: 0,
        unreadCountFailed: false,
        localNotifications: localUnread
      })
    ).toBe(false);
  });

  it('falls back to local notifications when the count request failed', () => {
    expect(
      resolveHasUnreadNotifications({
        online: true,
        unreadCount: 0,
        unreadCountFailed: true,
        localNotifications: localUnread
      })
    ).toBe(true);
  });

  it('uses local notifications when offline', () => {
    expect(
      resolveHasUnreadNotifications({
        online: false,
        unreadCount: 5,
        unreadCountFailed: false,
        localNotifications: [{ status: 'READ' }]
      })
    ).toBe(false);
  });
});

function pageResponse(
  items: Array<{ id: string }>,
  total: number,
  page: number,
  limit: number
) {
  return {
    data: {
      data: items,
      total,
      page,
      limit,
      hasMore: page * limit < total
    }
  };
}

describe('usePaginatedNotifications panel limits', () => {
  beforeEach(() => {
    getAllNotifications.mockReset();
  });

  it('loads the configured page size', async () => {
    getAllNotifications.mockResolvedValue(
      pageResponse(
        Array.from({ length: 10 }, (_, i) => ({ id: `n${i}` })),
        40,
        1,
        10
      )
    );

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10, maxItems: 50 })
    );

    await act(async () => {
      await result.current.reset();
    });

    expect(getAllNotifications).toHaveBeenCalledWith({ page: 1, limit: 10 });
    expect(result.current.items).toHaveLength(10);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.hasMoreBeyondCap).toBe(false);
  });

  it('stops loading once the soft maxItems cap is reached', async () => {
    getAllNotifications
      .mockResolvedValueOnce(
        pageResponse(
          Array.from({ length: 10 }, (_, i) => ({ id: `a${i}` })),
          80,
          1,
          10
        )
      )
      .mockResolvedValueOnce(
        pageResponse(
          Array.from({ length: 10 }, (_, i) => ({ id: `b${i}` })),
          80,
          2,
          10
        )
      )
      .mockResolvedValueOnce(
        pageResponse(
          Array.from({ length: 10 }, (_, i) => ({ id: `c${i}` })),
          80,
          3,
          10
        )
      )
      .mockResolvedValueOnce(
        pageResponse(
          Array.from({ length: 10 }, (_, i) => ({ id: `d${i}` })),
          80,
          4,
          10
        )
      )
      .mockResolvedValueOnce(
        pageResponse(
          Array.from({ length: 10 }, (_, i) => ({ id: `e${i}` })),
          80,
          5,
          10
        )
      );

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10, maxItems: 50 })
    );

    await act(async () => {
      await result.current.reset();
    });

    for (let i = 0; i < 4; i += 1) {
      await act(async () => {
        await result.current.loadMore();
      });
    }

    await waitFor(() => {
      expect(result.current.items).toHaveLength(50);
      expect(result.current.hasMore).toBe(false);
      expect(result.current.hasMoreBeyondCap).toBe(true);
    });

    const callsBefore = getAllNotifications.mock.calls.length;
    await act(async () => {
      await result.current.loadMore();
    });
    expect(getAllNotifications.mock.calls.length).toBe(callsBefore);
  });
});

describe('usePaginatedNotifications loading state (#1049)', () => {
  beforeEach(() => {
    getAllNotifications.mockReset();
  });

  it('leaves the loading state with an error when the request never settles', async () => {
    getAllNotifications.mockReturnValue(new Promise<never>(() => {}));

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10, maxItems: 50, timeoutMs: 20 })
    );

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await result.current.reset();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(true);
    expect(result.current.items).toEqual([]);
  });

  it('flags an error when the request fails', async () => {
    getAllNotifications.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10 })
    );

    await act(async () => {
      await result.current.reset();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(true);
  });

  it('settles as an empty list when the payload is missing', async () => {
    getAllNotifications.mockResolvedValue({ data: null });

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10 })
    );

    await act(async () => {
      await result.current.reset();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
    expect(result.current.items).toEqual([]);
    expect(result.current.hasMore).toBe(false);
  });

  it('clears a previous error once a retry succeeds', async () => {
    getAllNotifications
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce(pageResponse([{ id: 'n1' }], 1, 1, 10));

    const { result } = renderHook(() =>
      usePaginatedNotifications({ pageSize: 10 })
    );

    await act(async () => {
      await result.current.reset();
    });
    expect(result.current.isError).toBe(true);

    await act(async () => {
      await result.current.reset();
    });
    expect(result.current.isError).toBe(false);
    expect(result.current.items).toHaveLength(1);
  });
});

describe('parseNotificationsPage', () => {
  it('reads the paginated envelope', () => {
    expect(
      parseNotificationsPage(pageResponse([{ id: 'a' }], 15, 1, 10))
    ).toEqual({ items: [{ id: 'a' }], total: 15, hasMore: true });
  });

  it('reads a bare list', () => {
    expect(parseNotificationsPage({ data: [{ id: 'a' }] })).toEqual({
      items: [{ id: 'a' }],
      total: 1,
      hasMore: false
    });
  });

  it('treats a missing payload as an empty page', () => {
    expect(parseNotificationsPage(undefined)).toEqual({
      items: [],
      total: 0,
      hasMore: false
    });
    expect(parseNotificationsPage({ data: { data: null } })).toEqual({
      items: [],
      total: 0,
      hasMore: false
    });
  });
});
