import type { ChatThreadResponse } from '@/api/chat';

import type { ActionItem } from '@features/admin/ActionCenter/api/types';

export type DashboardFeedItem =
  | {
      kind: 'alert';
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

export function buildDashboardFeed(
  actions: ActionItem[],
  chats: ChatThreadResponse[]
): DashboardFeedItem[] {
  const rows: DashboardFeedItem[] = [
    ...actions.map((action) => ({
      kind: 'alert' as const,
      id: `alert-${action.id}`,
      sortAt: action.createdAt,
      action
    })),
    ...chats.map((chat) => ({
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
