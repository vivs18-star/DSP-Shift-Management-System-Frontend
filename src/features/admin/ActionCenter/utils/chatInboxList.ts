import { chatApi, type ChatThreadResponse } from '@/api/chat';

import { chatMatchesSearch } from './chatParticipants';

import type { ChatInboxFilter } from '../components/ChatInboxFilterTabs';

export { chatMatchesSearch };

/** Client-side inbox filter — matches title, participants, and last message preview. */
export function filterChatsBySearch(
  chats: ChatThreadResponse[],
  search: string,
  currentUserId?: string
): ChatThreadResponse[] {
  const needle = search.trim();
  if (!needle) return chats;
  return chats.filter((chat) => chatMatchesSearch(chat, needle, currentUserId));
}

/** Keep the open thread visible in the sidebar until the inbox API catches up. */
export function mergeSelectedChatIntoInbox(
  chats: ChatThreadResponse[],
  selectedChat: ChatThreadResponse | null,
  listFilter: ChatInboxFilter,
  search = '',
  currentUserId?: string
): ChatThreadResponse[] {
  if (!selectedChat || listFilter !== 'active') return chats;
  if (chats.some((chat) => chat.id === selectedChat.id)) return chats;

  const needle = search.trim();
  if (needle && !chatMatchesSearch(selectedChat, needle, currentUserId)) {
    return chats;
  }

  return [selectedChat, ...chats];
}

export function inboxDisplayTotal(
  apiTotal: number,
  chats: ChatThreadResponse[],
  inboxChats: ChatThreadResponse[],
  search = ''
): number {
  if (search.trim()) {
    return inboxChats.length;
  }
  if (inboxChats.length > chats.length) {
    return Math.max(apiTotal, inboxChats.length);
  }
  return apiTotal;
}

/** Load a thread from the active inbox, then archived, for New Chat reuse. */
export async function fetchMyChatThreadById(threadId: string): Promise<{
  chat: ChatThreadResponse;
  listFilter: ChatInboxFilter;
} | null> {
  const active = await chatApi.getMyChats({
    page: 1,
    limit: 50,
    archived: false
  });
  const activeMatch = active.items.find((thread) => thread.id === threadId);
  if (activeMatch) {
    return { chat: activeMatch, listFilter: 'active' };
  }

  const archived = await chatApi.getMyChats({
    page: 1,
    limit: 50,
    archived: true
  });
  const archivedMatch = archived.items.find((thread) => thread.id === threadId);
  if (archivedMatch) {
    return { chat: archivedMatch, listFilter: 'archived' };
  }

  return null;
}

/** Resolve a thread row from local inbox cache, then active/archived API lists. */
export async function resolveChatThreadById(
  threadId: string,
  localThreads: ChatThreadResponse[]
): Promise<ChatThreadResponse | null> {
  const local = localThreads.find((thread) => thread.id === threadId);
  if (local) return local;

  const found = await fetchMyChatThreadById(threadId);
  return found?.chat ?? null;
}
