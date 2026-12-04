import { useCallback, useMemo } from 'react';

import {
  countUnreadChatThreads,
  hasUnreadInboundMessage
} from '@features/admin/ActionCenter/utils/chatParticipants';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';

import { CHAT_MESSAGE_SOCKET_EVENT } from '@/api/chat';
import { useSocketListener } from '@/hooks/socket';
import {
  flattenInfiniteChatPages,
  useInfiniteMyChats
} from '@/hooks/useMyChats';

/** Total threads with unread inbound messages — for sidebar badge, etc. */
export function useUnreadChatCount(options?: { enabled?: boolean }) {
  const userId = useAppSelector((state) => state.user.id);
  const queryClient = useQueryClient();
  const enabled = options?.enabled !== false && Boolean(userId);

  const { data } = useInfiniteMyChats({
    enabled,
    pageSize: 50,
    archived: false
  });

  useSocketListener(
    CHAT_MESSAGE_SOCKET_EVENT,
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    }, [queryClient])
  );

  const chats = useMemo(
    () => flattenInfiniteChatPages(data?.pages),
    [data?.pages]
  );

  return useMemo(() => countUnreadChatThreads(chats, userId), [chats, userId]);
}

export { hasUnreadInboundMessage };
