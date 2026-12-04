import { describe, expect, it } from 'vitest';

import { getPreHandoffSessionMessages } from './sessionMessages';

import type { HelpChatMessageDTO } from '@api/types/helpChat.dto';

const msg = (
  partial: Pick<HelpChatMessageDTO, 'id' | 'role' | 'content'> &
    Partial<HelpChatMessageDTO>
): HelpChatMessageDTO => ({
  createdAt: '2026-01-01T00:00:00.000Z',
  ...partial
});

describe('getPreHandoffSessionMessages', () => {
  const aiUser = msg({
    id: '1',
    role: 'USER',
    content: 'How do I clock in?'
  });
  const assistant = msg({
    id: '2',
    role: 'ASSISTANT',
    content: 'Here is how…'
  });
  const liveUser = msg({
    id: '3',
    role: 'USER',
    content: 'Still stuck',
    authorUserId: 'dsp-1'
  });
  const staff = msg({
    id: '4',
    role: 'STAFF',
    content: 'I can help',
    authorUserId: 'admin-1'
  });

  it('returns all messages when not in live mode', () => {
    const messages = [aiUser, assistant, liveUser, staff];
    expect(
      getPreHandoffSessionMessages(messages, {
        isLiveMode: false,
        hasLiveMessages: true
      })
    ).toEqual(messages);
  });

  it('keeps mirrored messages when live mode has no live thread yet', () => {
    const messages = [aiUser, assistant, liveUser, staff];
    expect(
      getPreHandoffSessionMessages(messages, {
        isLiveMode: true,
        hasLiveMessages: false
      })
    ).toEqual(messages);
  });

  it('drops STAFF and authored USER when live thread is shown', () => {
    expect(
      getPreHandoffSessionMessages([aiUser, assistant, liveUser, staff], {
        isLiveMode: true,
        hasLiveMessages: true
      })
    ).toEqual([aiUser, assistant]);
  });

  it('still shows AI-only history once after handoff', () => {
    expect(
      getPreHandoffSessionMessages([aiUser, assistant], {
        isLiveMode: true,
        hasLiveMessages: true
      })
    ).toEqual([aiUser, assistant]);
  });

  it('never throws on a malformed session payload (#1071)', () => {
    expect(
      getPreHandoffSessionMessages(null as unknown as HelpChatMessageDTO[], {
        isLiveMode: false,
        hasLiveMessages: false
      })
    ).toEqual([]);
    expect(
      getPreHandoffSessionMessages(
        [aiUser, null, assistant] as unknown as HelpChatMessageDTO[],
        { isLiveMode: true, hasLiveMessages: true }
      )
    ).toEqual([aiUser, assistant]);
  });
});
