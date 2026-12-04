import { describe, expect, it } from 'vitest';

import {
  extractBlackoutExceptionIdFromNotification,
  stripBlackoutExceptionDeepLink
} from './blackoutExceptionNotificationDeepLink';

describe('blackout exception notification deep links', () => {
  const exceptionId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

  it('extracts the exception id from the message marker', () => {
    expect(
      extractBlackoutExceptionIdFromNotification({
        message: `DSP requested an exception. <!--rg-blackout-exception:${exceptionId}-->`
      })
    ).toBe(exceptionId);
  });

  it('rejects malformed identifiers', () => {
    expect(
      extractBlackoutExceptionIdFromNotification({
        message: '<!--rg-blackout-exception:not-a-uuid-->'
      })
    ).toBeNull();
  });

  it('strips the marker for display', () => {
    expect(
      stripBlackoutExceptionDeepLink(
        `DSP requested an exception. <!--rg-blackout-exception:${exceptionId}-->`
      )
    ).toBe('DSP requested an exception.');
  });
});
