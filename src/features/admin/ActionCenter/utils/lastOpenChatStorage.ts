import type { ChatInboxFilter } from '../components/ChatInboxFilterTabs';

export type LastOpenChatScope = 'admin' | 'dsp';

export type LastOpenChat = {
  chatId: string;
  listFilter: ChatInboxFilter;
};

function storageKey(
  scope: LastOpenChatScope,
  userId: string | null | undefined
): string | null {
  if (!userId) return null;
  return `chat-last-thread:${scope}:${userId}`;
}

export function readLastOpenChat(
  scope: LastOpenChatScope,
  userId?: string | null
): LastOpenChat | null {
  try {
    const key = storageKey(scope, userId);
    if (!key) return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastOpenChat>;
    if (typeof parsed.chatId !== 'string' || !parsed.chatId.trim()) {
      return null;
    }
    return {
      chatId: parsed.chatId,
      listFilter: parsed.listFilter === 'archived' ? 'archived' : 'active'
    };
  } catch {
    return null;
  }
}

export function writeLastOpenChat(
  scope: LastOpenChatScope,
  userId: string | null | undefined,
  chat: LastOpenChat
): void {
  try {
    const key = storageKey(scope, userId);
    if (!key) return;
    sessionStorage.setItem(key, JSON.stringify(chat));
  } catch {
    /* sessionStorage may be unavailable */
  }
}

export function clearLastOpenChat(
  scope: LastOpenChatScope,
  userId?: string | null
): void {
  try {
    const key = storageKey(scope, userId);
    if (!key) return;
    sessionStorage.removeItem(key);
  } catch {
    /* sessionStorage may be unavailable */
  }
}
