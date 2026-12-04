import type { ChatThreadResponse } from '@/api/chat';

import { getDirectPeerUserId } from './chatPeerInbox';
import { groupParticipantSetKey } from './chatSubchatGroups';
import {
  getUnreadMessageCount,
  isGroupLikeThread
} from './chatParticipants';

function threadActivityTime(chat: ChatThreadResponse): number {
  const raw =
    chat.lastMessageAt ?? chat.updatedAt ?? chat.createdAt ?? '';
  const ts = Date.parse(raw);
  return Number.isNaN(ts) ? 0 : ts;
}

export type PeerInboxGroup = {
  key: string;
  peerUserId: string | null;
  participantSetKey: string | null;
  /** Most recently active thread — used for parent row preview when collapsed. */
  headlineThread: ChatThreadResponse;
  subchats: ChatThreadResponse[];
};

function inboxGroupKey(
  chat: ChatThreadResponse,
  currentUserId?: string
): string {
  const peerId = getDirectPeerUserId(chat, currentUserId);
  if (peerId) return `direct:${peerId}`;
  const setKey = groupParticipantSetKey(chat);
  if (setKey) return `room:${setKey}`;
  return `thread:${chat.id}`;
}

export function buildPeerInboxGroups(
  threads: ChatThreadResponse[],
  currentUserId?: string
): PeerInboxGroup[] {
  const buckets = new Map<string, ChatThreadResponse[]>();

  for (const chat of threads) {
    const key = inboxGroupKey(chat, currentUserId);
    const list = buckets.get(key) ?? [];
    list.push(chat);
    buckets.set(key, list);
  }

  const groups: PeerInboxGroup[] = [];

  for (const [key, subchats] of buckets) {
    const sorted = [...subchats].sort(
      (a, b) => threadActivityTime(b) - threadActivityTime(a)
    );
    const headlineThread = sorted[0]!;
    const peerUserId = getDirectPeerUserId(headlineThread, currentUserId);
    const participantSetKey = isGroupLikeThread(headlineThread)
      ? groupParticipantSetKey(headlineThread)
      : null;

    groups.push({
      key,
      peerUserId,
      participantSetKey,
      headlineThread,
      subchats: sorted
    });
  }

  groups.sort(
    (a, b) =>
      threadActivityTime(b.headlineThread) -
      threadActivityTime(a.headlineThread)
  );

  return groups;
}

/** Sum of unread inbound messages across all sub-chats in a peer group. */
export function countUnreadSubchats(
  subchats: ChatThreadResponse[],
  currentUserId?: string
): number {
  return subchats.reduce(
    (total, chat) => total + getUnreadMessageCount(chat, currentUserId),
    0
  );
}

export function groupContainsThreadId(
  group: PeerInboxGroup,
  threadId: string | null | undefined
): boolean {
  if (!threadId) return false;
  return group.subchats.some((s) => s.id === threadId);
}

/** Participant ids for `POST /chat/threads` when opening a new subchat in this group. */
export function participantIdsForNewSubchat(
  group: PeerInboxGroup,
  currentUserId?: string
): string[] {
  if (group.peerUserId) return [group.peerUserId];
  const ref = group.headlineThread;
  return (ref.participants ?? [])
    .map((p) => p.userId)
    .filter(
      (id): id is string => Boolean(id) && id !== currentUserId
    );
}
