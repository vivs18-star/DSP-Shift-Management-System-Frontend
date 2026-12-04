import { type InfiniteData, type QueryClient } from '@tanstack/react-query';

import {
  chatApi,
  type ChatThreadResponse,
  type MyChatsPageResponse
} from '@/api/chat';

export const MY_CHATS_QUERY_ROOT = 'my-chats' as const;

/** Optimistic read state for one thread row in the inbox cache. */
export function applyThreadReadToChatThread(
  thread: ChatThreadResponse,
  threadId: string,
  viewerUserId?: string
): ChatThreadResponse {
  if (thread.id !== threadId) return thread;

  const readAt = new Date().toISOString();
  return {
    ...thread,
    unreadCount: 0,
    participants: thread.participants?.map((participant) =>
      viewerUserId && participant.userId === viewerUserId
        ? { ...participant, lastReadAt: readAt }
        : participant
    )
  };
}

function patchMyChatsPage(
  page: MyChatsPageResponse,
  threadId: string,
  viewerUserId?: string
): MyChatsPageResponse {
  let changed = false;
  const items = page.items.map((thread) => {
    const next = applyThreadReadToChatThread(thread, threadId, viewerUserId);
    if (next !== thread) changed = true;
    return next;
  });
  return changed ? { ...page, items } : page;
}

/** Patch all cached `my-chats` queries (paginated + infinite) for a read thread. */
export function patchMyChatsQueriesThreadRead(
  queryClient: QueryClient,
  threadId: string,
  viewerUserId?: string
): void {
  queryClient.setQueriesData(
    { queryKey: [MY_CHATS_QUERY_ROOT] },
    (old: unknown) => {
      if (!old || typeof old !== 'object') return old;

      if ('items' in old && Array.isArray((old as MyChatsPageResponse).items)) {
        return patchMyChatsPage(
          old as MyChatsPageResponse,
          threadId,
          viewerUserId
        );
      }

      if (
        'pages' in old &&
        Array.isArray((old as InfiniteData<MyChatsPageResponse>).pages)
      ) {
        const data = old as InfiniteData<MyChatsPageResponse>;
        let anyChanged = false;
        const pages = data.pages.map((page) => {
          const patched = patchMyChatsPage(page, threadId, viewerUserId);
          if (patched !== page) anyChanged = true;
          return patched;
        });
        return anyChanged ? { ...data, pages } : data;
      }

      return old;
    }
  );
}

const markReadInFlight = new Set<string>();

/**
 * Clears unread in the React Query cache immediately, then syncs read state on
 * the server. On API failure, invalidates inbox queries to reconcile.
 */
export function markThreadReadInBackground(
  queryClient: QueryClient,
  threadId: string,
  viewerUserId: string | undefined,
  options?: {
    onError?: (error: unknown) => void;
  }
): void {
  if (!threadId) return;

  patchMyChatsQueriesThreadRead(queryClient, threadId, viewerUserId);

  if (markReadInFlight.has(threadId)) return;

  markReadInFlight.add(threadId);
  void chatApi
    .markThreadRead(threadId)
    .catch((error) => {
      void queryClient.invalidateQueries({ queryKey: [MY_CHATS_QUERY_ROOT] });
      options?.onError?.(error);
    })
    .finally(() => {
      markReadInFlight.delete(threadId);
    });
}
