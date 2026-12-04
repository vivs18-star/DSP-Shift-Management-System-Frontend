import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';

import {
  chatApi,
  type ChatThreadResponse,
  type DirectThreadSummary
} from '@/api/chat';

import { getDirectPeerUserId } from '../utils/chatPeerInbox';
import { isGroupLikeThread } from '../utils/chatParticipants';
import { threadsShareSubchatGroup } from '../utils/chatSubchatGroups';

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
 * Subchat threads for the open conversation — direct peer threads or group
 * room threads with the same participant set.
 */
export function useSubchatThreads(
  activeChat: ChatThreadResponse | null,
  currentUserId: string | undefined,
  inboxThreads: ChatThreadResponse[] = []
) {
  const peerUserId = activeChat
    ? getDirectPeerUserId(activeChat, currentUserId)
    : null;
  const isGroup = activeChat ? isGroupLikeThread(activeChat) : false;
  const subchatsEnabled = Boolean(
    activeChat?.id && (isGroup || Boolean(peerUserId))
  );

  const { data, isLoading } = useQuery({
    queryKey: ['chat', 'subchats', activeChat?.id],
    queryFn: () => chatApi.getSubchatThreads(activeChat!.id),
    enabled: subchatsEnabled,
    staleTime: 15_000
  });

  const threads = useMemo((): DirectThreadSummary[] => {
    if (!activeChat?.id || !subchatsEnabled) return [];

    const fromApi = data?.threads ?? [];
    const byId = new Map<string, DirectThreadSummary>();

    for (const row of fromApi) {
      byId.set(row.id, row);
    }

    for (const chat of inboxThreads) {
      if (threadsShareSubchatGroup(chat, activeChat, currentUserId)) {
        const existing = byId.get(chat.id);
        byId.set(chat.id, {
          ...summaryFromChat(chat),
          ...(existing?.tags ? { tags: existing.tags } : {})
        });
      }
    }

    const existing = byId.get(activeChat.id);
    byId.set(activeChat.id, {
      ...summaryFromChat(activeChat),
      ...(existing?.tags ? { tags: existing.tags } : {})
    });

    const merged = Array.from(byId.values());
    merged.sort((a, b) => {
      const ta = Date.parse(a.lastMessageAt ?? '') || 0;
      const tb = Date.parse(b.lastMessageAt ?? '') || 0;
      return tb - ta;
    });
    return merged;
  }, [
    activeChat,
    currentUserId,
    data?.threads,
    inboxThreads,
    subchatsEnabled
  ]);

  return { threads, isLoading, peerUserId, isGroup };
}
