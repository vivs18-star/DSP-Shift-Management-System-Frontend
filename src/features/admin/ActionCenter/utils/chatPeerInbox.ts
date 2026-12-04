import type { ChatThreadResponse } from '@/api/chat';

import {
  counterpartyParticipants,
  hasUnreadInboundMessage,
  isGroupLikeThread
} from './chatParticipants';

/** Counterparty user id for a 2-party direct thread; null for groups or ambiguous directs. */
export function getDirectPeerUserId(
  chat: ChatThreadResponse,
  currentUserId?: string
): string | null {
  if (isGroupLikeThread(chat)) return null;
  const peers = counterpartyParticipants(chat.participants, currentUserId);
  if (peers.length !== 1) return null;
  return peers[0]?.userId ?? null;
}

function threadActivityTime(chat: ChatThreadResponse): number {
  const raw =
    chat.lastMessageAt ?? chat.updatedAt ?? chat.createdAt ?? '';
  const ts = Date.parse(raw);
  return Number.isNaN(ts) ? 0 : ts;
}

/**
 * One sidebar row per direct peer (most recently active thread wins the preview).
 * Group / room threads remain one row per thread.
 */
export function collapseDirectPeerInbox(
  threads: ChatThreadResponse[],
  currentUserId?: string
): ChatThreadResponse[] {
  const byPeer = new Map<string, ChatThreadResponse>();
  const standalone: ChatThreadResponse[] = [];

  for (const chat of threads) {
    const peerId = getDirectPeerUserId(chat, currentUserId);
    if (!peerId) {
      standalone.push(chat);
      continue;
    }

    const existing = byPeer.get(peerId);
    if (!existing) {
      byPeer.set(peerId, chat);
      continue;
    }

    const chatUnread = hasUnreadInboundMessage(chat, currentUserId);
    const existingUnread = hasUnreadInboundMessage(existing, currentUserId);
    if (chatUnread && !existingUnread) {
      byPeer.set(peerId, chat);
      continue;
    }
    if (existingUnread && !chatUnread) {
      continue;
    }

    if (threadActivityTime(chat) > threadActivityTime(existing)) {
      byPeer.set(peerId, chat);
    }
  }

  const merged = [...standalone, ...byPeer.values()];
  merged.sort((a, b) => threadActivityTime(b) - threadActivityTime(a));
  return merged;
}

export function isPeerInboxRowActive(
  rowChat: ChatThreadResponse,
  selectedChat: ChatThreadResponse | null | undefined,
  currentUserId?: string
): boolean {
  if (!selectedChat) return false;
  if (rowChat.id === selectedChat.id) return true;

  const rowPeer = getDirectPeerUserId(rowChat, currentUserId);
  const selectedPeer = getDirectPeerUserId(selectedChat, currentUserId);
  return (
    rowPeer != null && selectedPeer != null && rowPeer === selectedPeer
  );
}

export function directThreadTabLabel(
  thread: {
    id: string;
    title?: string | null;
    lastMessageAt?: string | null;
  },
  index: number,
  labelForNumber: (number: number) => string,
  untitledLabel?: string
): string {
  const title = thread.title?.trim();
  if (title) return title;
  if (!thread.lastMessageAt && untitledLabel) {
    return untitledLabel;
  }
  return labelForNumber(index + 1);
}
