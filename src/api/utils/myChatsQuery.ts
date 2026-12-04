import { withTimeout } from './withTimeout';

/**
 * Upper bound for one `GET /chat` inbox load, auth handling included (token
 * read, a queued token refresh and the request itself).
 */
export const MY_CHATS_QUERY_TIMEOUT_MS = 20_000;

/**
 * Runs one inbox load and fails it with a {@link TimeoutError} when it has not
 * settled in time. Without this bound a request stuck before axios's own
 * timeout applies keeps the query pending, and the `/dsp/chat` Conversations
 * panel stays on its skeleton rows forever (#1028).
 */
export function loadMyChatsBounded<T>(
  load: () => Promise<T>,
  ms = MY_CHATS_QUERY_TIMEOUT_MS
): Promise<T> {
  return withTimeout(load(), ms, 'Loading conversations');
}

export type ConversationListState = 'loading' | 'empty' | 'list';

/**
 * What the Conversations panel shows: skeleton rows only while the first load
 * is genuinely in flight. A failed load falls back to the empty state
 * ("No conversations yet. Start a chat") instead of the skeleton (#1028).
 */
export function resolveConversationListState({
  isLoading,
  isError,
  count
}: {
  isLoading: boolean;
  isError: boolean;
  count: number;
}): ConversationListState {
  if (isLoading && !isError) return 'loading';
  return count > 0 ? 'list' : 'empty';
}
