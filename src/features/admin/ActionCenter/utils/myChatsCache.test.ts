import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { ChatThreadResponse, MyChatsPageResponse } from '@/api/chat';

import {
  applyThreadReadToChatThread,
  patchMyChatsQueriesThreadRead
} from './myChatsCache';

vi.mock('@/api/chat', () => ({
  chatApi: {
    markThreadRead: vi.fn()
  }
}));

const thread = (id: string, unread = 3): ChatThreadResponse => ({
  id,
  threadType: 'Direct',
  unreadCount: unread,
  participants: [
    {
      userId: 'viewer',
      user: { id: 'viewer', firstName: 'V', lastName: '' }
    }
  ]
});

describe('myChatsCache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('applyThreadReadToChatThread clears unread for matching id', () => {
    const updated = applyThreadReadToChatThread(thread('a', 5), 'a', 'viewer');
    expect(updated.unreadCount).toBe(0);
    expect(updated.participants?.[0]?.lastReadAt).toBeTruthy();
  });

  it('applyThreadReadToChatThread leaves other threads unchanged', () => {
    const original = thread('b', 2);
    const updated = applyThreadReadToChatThread(original, 'a', 'viewer');
    expect(updated).toBe(original);
  });

  it('patchMyChatsQueriesThreadRead updates paginated my-chats cache', () => {
    const queryClient = new QueryClient();
    const page: MyChatsPageResponse = {
      items: [thread('one', 4), thread('two', 1)],
      meta: { total: 2, page: 1, limit: 50, totalPages: 1 }
    };
    queryClient.setQueryData(['my-chats', '', 1, 50, 'active'], page);

    patchMyChatsQueriesThreadRead(queryClient, 'one', 'viewer');

    const next = queryClient.getQueryData<MyChatsPageResponse>([
      'my-chats',
      '',
      1,
      50,
      'active'
    ]);
    expect(next?.items[0]?.unreadCount).toBe(0);
    expect(next?.items[1]?.unreadCount).toBe(1);
  });
});
