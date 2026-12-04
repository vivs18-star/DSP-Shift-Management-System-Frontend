import type { ChatThreadResponse } from '@/api/chat';

import { getDirectPeerUserId } from './chatPeerInbox';
import { isGroupLikeThread } from './chatParticipants';

/** Stable key for all subchats that share the same participant set (group rooms). */
export function groupParticipantSetKey(
  chat: ChatThreadResponse
): string | null {
  if (!isGroupLikeThread(chat)) return null;
  const ids = (chat.participants ?? [])
    .map((p) => p.userId)
    .filter(Boolean)
    .sort();
  if (ids.length < 2) return null;
  return ids.join(':');
}

export function threadsShareSubchatGroup(
  a: ChatThreadResponse,
  b: ChatThreadResponse,
  currentUserId?: string
): boolean {
  const peerA = getDirectPeerUserId(a, currentUserId);
  const peerB = getDirectPeerUserId(b, currentUserId);
  if (peerA && peerB) return peerA === peerB;

  const keyA = groupParticipantSetKey(a);
  const keyB = groupParticipantSetKey(b);
  if (keyA && keyB) return keyA === keyB;

  return false;
}
