import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';

import {
  chatApi,
  type ChatThreadResponse,
  type DirectThreadSummary
} from '@/api/chat';

import { getDirectPeerUserId } from '../utils/chatPeerInbox';

function summaryFromChat(chat: ChatThreadResponse): DirectThreadSummary {
  return {
    id: chat.id,
    title: chat.title ?? null,
    lastMessageAt: chat.lastMessageAt ?? null,
    lastMessagePreview: chat.lastMessagePreview ?? null,
    tags: []
  };
}

/**
 * All direct threads between the viewer and a single peer (for in-thread tabs).
 */
export function usePeerDirectThreads(
  peerUserId: string | null,
  currentUserId: string | undefined,
  activeChat: ChatThreadResponse | null,
  inboxThreads: ChatThreadResponse[] = []
) {
  const { data, isLoading } = useQuery({
    queryKey: ['chat', 'direct-with', peerUserId],
    queryFn: () => chatApi.getDirectThreadsWithUser(peerUserId!),
    enabled: Boolean(peerUserId),
    staleTime: 15_000
  });

  const threads = useMemo((): DirectThreadSummary[] => {
    if (!peerUserId) return [];

    const fromApi = data?.threads ?? [];
    const byId = new Map<string, DirectThreadSummary>();

    for (const row of fromApi) {
      byId.set(row.id, row);
    }

    for (const chat of inboxThreads) {
      if (getDirectPeerUserId(chat, currentUserId) === peerUserId) {
        const existing = byId.get(chat.id);
        byId.set(chat.id, {
          ...summaryFromChat(chat),
          ...(existing?.tags ? { tags: existing.tags } : {})
        });
      }
    }

    if (
      activeChat?.id &&
      getDirectPeerUserId(activeChat, currentUserId) === peerUserId
    ) {
      const existing = byId.get(activeChat.id);
      byId.set(activeChat.id, {
        ...summaryFromChat(activeChat),
        ...(existing?.tags ? { tags: existing.tags } : {})
      });
    }

    const merged = Array.from(byId.values());
    merged.sort((a, b) => {
      const ta = Date.parse(a.lastMessageAt ?? '') || 0;
      const tb = Date.parse(b.lastMessageAt ?? '') || 0;
      return tb - ta;
    });
    return merged;
  }, [activeChat, currentUserId, data?.threads, inboxThreads, peerUserId]);

  return { threads, isLoading };
}
