import { describe, expect, it } from 'vitest';

import {
  extractActionItemIdFromChannel,
  extractActionItemIdFromMessage,
  extractActionItemIdFromNotification,
  stripActionCenterDeepLink
} from './actionCenterNotificationDeepLink';

describe('actionCenterNotificationDeepLink', () => {
  const actionItemId = '11111111-2222-3333-4444-555555555555';

  it('extracts action item id from channel', () => {
    expect(extractActionItemIdFromChannel(`ac:${actionItemId}`)).toBe(
      actionItemId
    );
    expect(extractActionItemIdFromChannel('IN_APP')).toBeNull();
  });

  it('extracts and strips message marker', () => {
    const message = `A new Action Center alert is available for review. <!--rg-action-item:${actionItemId}-->`;
    expect(extractActionItemIdFromMessage(message)).toBe(actionItemId);
    expect(stripActionCenterDeepLink(message)).toBe(
      'A new Action Center alert is available for review.'
    );
  });

  it('prefers channel over message when both exist', () => {
    const channelId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const messageId = '11111111-2222-3333-4444-555555555555';
    expect(
      extractActionItemIdFromNotification({
        channel: `ac:${channelId}`,
        message: `Hello <!--rg-action-item:${messageId}-->`
      })
    ).toBe(channelId);
  });

  it('falls back to message when channel is missing', () => {
    expect(
      extractActionItemIdFromNotification({
        channel: 'IN_APP',
        message: `Hello <!--rg-action-item:${actionItemId}-->`
      })
    ).toBe(actionItemId);
  });
});
