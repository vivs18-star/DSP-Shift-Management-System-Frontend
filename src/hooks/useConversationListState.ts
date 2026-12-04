import { useEffect, useState } from 'react';

import {
  MY_CHATS_QUERY_TIMEOUT_MS,
  resolveConversationListState,
  type ConversationListState
} from '@api/utils/myChatsQuery';

/**
 * Longest the Conversations panel may show its skeleton rows for one load.
 * A little above the inbox query's own bound, so a normal timeout settles
 * through the query error first; this is the last-resort guard (#1028).
 */
export const CONVERSATION_LIST_MAX_SKELETON_MS =
  MY_CHATS_QUERY_TIMEOUT_MS + 5_000;

/**
 * What the Conversations panel shows, with a client-side max wait: skeleton
 * rows only while a load is in flight and has not exceeded `maxWaitMs`. Once
 * that elapses (a hung request, a query that never settles) the panel falls
 * back to the empty state ("No conversations yet. Start a chat"), and the
 * list still replaces it as soon as the data arrives (#1028).
 */
export function useConversationListState(
  {
    isLoading,
    isError,
    count
  }: {
    isLoading: boolean;
    isError: boolean;
    count: number;
  },
  maxWaitMs = CONVERSATION_LIST_MAX_SKELETON_MS
): ConversationListState {
  const [waitedTooLong, setWaitedTooLong] = useState(false);

  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => setWaitedTooLong(true), maxWaitMs);
    return () => {
      clearTimeout(timer);
      setWaitedTooLong(false);
    };
  }, [isLoading, maxWaitMs]);

  return resolveConversationListState({
    isLoading: isLoading && !waitedTooLong,
    isError,
    count
  });
}
