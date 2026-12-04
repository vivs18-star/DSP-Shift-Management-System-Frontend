import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  MY_CHATS_QUERY_TIMEOUT_MS,
  loadMyChatsBounded,
  resolveConversationListState
} from './myChatsQuery';
import { TimeoutError } from './withTimeout';

afterEach(() => {
  vi.useRealTimers();
});

describe('loadMyChatsBounded (#1028)', () => {
  it('resolves with the inbox when the load settles in time', async () => {
    const page = {
      items: [],
      meta: { total: 0, page: 1, limit: 50, totalPages: 1 }
    };
    await expect(loadMyChatsBounded(() => Promise.resolve(page))).resolves.toBe(
      page
    );
  });

  it('fails a load that never settles so the panel leaves its skeleton', async () => {
    vi.useFakeTimers();
    const pending = loadMyChatsBounded(() => new Promise<never>(() => {}));
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(MY_CHATS_QUERY_TIMEOUT_MS);
    await assertion;
  });

  it('passes a request failure through unchanged', async () => {
    const error = new Error('boom');
    await expect(loadMyChatsBounded(() => Promise.reject(error))).rejects.toBe(
      error
    );
  });
});

describe('resolveConversationListState (#1028)', () => {
  it('shows skeletons only while the first load is in flight', () => {
    expect(
      resolveConversationListState({ isLoading: true, isError: false, count: 0 })
    ).toBe('loading');
  });

  it('resolves an empty inbox to the empty state', () => {
    expect(
      resolveConversationListState({
        isLoading: false,
        isError: false,
        count: 0
      })
    ).toBe('empty');
  });

  it('resolves a failed load to the empty state, not the skeleton', () => {
    expect(
      resolveConversationListState({ isLoading: true, isError: true, count: 0 })
    ).toBe('empty');
    expect(
      resolveConversationListState({ isLoading: false, isError: true, count: 0 })
    ).toBe('empty');
  });

  it('renders the list once conversations have loaded', () => {
    expect(
      resolveConversationListState({
        isLoading: false,
        isError: false,
        count: 3
      })
    ).toBe('list');
  });
});
