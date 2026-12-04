import { describe, expect, it } from 'vitest';

import { shouldAutoMarkAnnouncementOpened } from './announcementPassiveOpen';

describe('shouldAutoMarkAnnouncementOpened', () => {
  it('skips passive open when acknowledgement is required', () => {
    expect(
      shouldAutoMarkAnnouncementOpened({
        requireAcknowledgement: true,
        openedAt: null,
        acknowledgedAt: null
      })
    ).toBe(false);
  });

  it('skips passive open when already opened or acknowledged', () => {
    expect(
      shouldAutoMarkAnnouncementOpened({
        requireAcknowledgement: false,
        openedAt: '2026-01-01T00:00:00.000Z',
        acknowledgedAt: null
      })
    ).toBe(false);

    expect(
      shouldAutoMarkAnnouncementOpened({
        requireAcknowledgement: false,
        openedAt: null,
        acknowledgedAt: '2026-01-01T00:00:00.000Z'
      })
    ).toBe(false);
  });

  it('allows passive open for optional announcements not yet opened', () => {
    expect(
      shouldAutoMarkAnnouncementOpened({
        requireAcknowledgement: false,
        openedAt: null,
        acknowledgedAt: null
      })
    ).toBe(true);
  });
});
