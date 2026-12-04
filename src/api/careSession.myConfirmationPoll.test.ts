import { describe, expect, it } from 'vitest';

import { myConfirmationRefetchInterval } from './careSessionPoll';

describe('myConfirmationRefetchInterval', () => {
  it('does not poll while the socket is connected', () => {
    expect(
      myConfirmationRefetchInterval({
        enabled: true,
        socketConnected: true,
        fetchFailureCount: 0
      })
    ).toBe(false);
  });

  it('polls every 30s only while the socket is down', () => {
    expect(
      myConfirmationRefetchInterval({
        enabled: true,
        socketConnected: false,
        fetchFailureCount: 0
      })
    ).toBe(30_000);
  });

  it('backs off to 60s after a failed fetch while disconnected', () => {
    expect(
      myConfirmationRefetchInterval({
        enabled: true,
        socketConnected: false,
        fetchFailureCount: 1
      })
    ).toBe(60_000);
  });

  it('stays off when the query is disabled', () => {
    expect(
      myConfirmationRefetchInterval({
        enabled: false,
        socketConnected: false,
        fetchFailureCount: 0
      })
    ).toBe(false);
  });
});
