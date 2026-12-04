import { describe, expect, it } from 'vitest';

import type { ChatThreadResponse } from '@/api/chat';

import {
  collapseDirectPeerInbox,
  directThreadTabLabel,
  getDirectPeerUserId,
  isPeerInboxRowActive
} from './chatPeerInbox';

const me = 'user-me';
const peerA = 'peer-a';

function directThread(
  id: string,
  peerId: string,
  lastMessageAt: string
): ChatThreadResponse {
  return {
    id,
    threadType: 'Direct',
    participants: [
      { userId: me, user: { id: me, firstName: 'Me', lastName: '' } },
      {
        userId: peerId,
        user: { id: peerId, firstName: 'Peer', lastName: 'One' }
      }
    ],
    lastMessageAt
  };
}

describe('chatPeerInbox', () => {
  it('groups direct threads by peer and keeps the most recent preview', () => {
    const threads = [
      directThread('t-old', peerA, '2024-01-01T00:00:00.000Z'),
      directThread('t-new', peerA, '2024-06-01T00:00:00.000Z')
    ];

    const collapsed = collapseDirectPeerInbox(threads, me);
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]?.id).toBe('t-new');
  });

  it('uses untitled label for subchats without messages', () => {
    expect(
      directThreadTabLabel(
        { id: 't1', title: null, lastMessageAt: null },
        0,
        (n: number) => `Chat ${n}`,
        'New conversation'
      )
    ).toBe('New conversation');
  });

  it('detects active inbox row across peer thread tabs', () => {
    const row = directThread('t-new', peerA, '2024-06-01T00:00:00.000Z');
    const selected = directThread('t-old', peerA, '2024-01-01T00:00:00.000Z');
    expect(isPeerInboxRowActive(row, selected, me)).toBe(true);
    expect(getDirectPeerUserId(row, me)).toBe(peerA);
  });
});
