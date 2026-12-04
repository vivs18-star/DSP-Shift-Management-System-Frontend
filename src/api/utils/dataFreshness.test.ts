import { describe, expect, it } from 'vitest';

import { DEFAULT_STALE_AFTER_MS, getDataFreshnessReason } from './dataFreshness';

const NOW = Date.parse('2026-11-14T12:00:00.000Z');

describe('getDataFreshnessReason', () => {
  it('is fresh for recently loaded data while online', () => {
    expect(
      getDataFreshnessReason({
        dataUpdatedAt: NOW - 5 * 60 * 1000,
        now: NOW,
        isOnline: true
      })
    ).toBeNull();
  });

  it('never flags data that was never loaded', () => {
    expect(
      getDataFreshnessReason({ dataUpdatedAt: 0, now: NOW, isOnline: false })
    ).toBeNull();
  });

  it('flags data older than the default 60 minute threshold', () => {
    expect(DEFAULT_STALE_AFTER_MS).toBe(60 * 60 * 1000);
    expect(
      getDataFreshnessReason({
        dataUpdatedAt: NOW - DEFAULT_STALE_AFTER_MS,
        now: NOW,
        isOnline: true
      })
    ).toBe('old');
  });

  it('respects a custom threshold', () => {
    expect(
      getDataFreshnessReason({
        dataUpdatedAt: NOW - 2 * 60 * 1000,
        now: NOW,
        isOnline: true,
        staleAfterMs: 60 * 1000
      })
    ).toBe('old');
  });

  it('flags cached data while offline', () => {
    expect(
      getDataFreshnessReason({ dataUpdatedAt: NOW, now: NOW, isOnline: false })
    ).toBe('offline');
  });

  it('flags cached data when the last refresh failed', () => {
    expect(
      getDataFreshnessReason({
        dataUpdatedAt: NOW,
        now: NOW,
        isOnline: true,
        isError: true
      })
    ).toBe('refreshFailed');
  });
});
