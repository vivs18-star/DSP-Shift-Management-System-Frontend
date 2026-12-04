import type { ChatThreadResponse } from '@/api/chat';

import type { ActionItem } from '../api/types';

export type ActionCenterFeedItem =
  | {
      kind: 'action';
      id: string;
      sortAt: string;
      action: ActionItem;
    }
  | {
      kind: 'message';
      id: string;
      sortAt: string;
      chat: ChatThreadResponse;
    };

export function buildActionCenterFeed(
  actions: ActionItem[],
  chats: ChatThreadResponse[]
): ActionCenterFeedItem[] {
  const rows: ActionCenterFeedItem[] = [
    ...(actions ?? []).map((action) => ({
      kind: 'action' as const,
      id: `action-${action.id}`,
      sortAt: action.createdAt,
      action
    })),
    ...(chats ?? []).map((chat) => ({
      kind: 'message' as const,
      id: `message-${chat.id}`,
      sortAt: chat.lastMessageAt ?? chat.updatedAt ?? chat.createdAt ?? '',
      chat
    }))
  ];

  return rows.sort(
    (a, b) => new Date(b.sortAt).getTime() - new Date(a.sortAt).getTime()
  );
}
