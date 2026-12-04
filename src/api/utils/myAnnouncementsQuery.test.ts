import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  MY_ANNOUNCEMENTS_QUERY_TIMEOUT_MS,
  loadMyAnnouncementsBounded,
  normalizeMyAnnouncementsEnvelope,
  shouldRetryMyAnnouncements
} from './myAnnouncementsQuery';
import { TimeoutError } from './withTimeout';

afterEach(() => {
  vi.useRealTimers();
});

describe('loadMyAnnouncementsBounded (#1025)', () => {
  it('resolves with the feed when the load settles in time', async () => {
    const feed = { success: true, data: [] };
    await expect(
      loadMyAnnouncementsBounded(() => Promise.resolve(feed))
    ).resolves.toBe(feed);
  });

  it('fails a load that never settles so the card leaves its skeleton', async () => {
    vi.useFakeTimers();
    const pending = loadMyAnnouncementsBounded(
      () => new Promise<never>(() => {})
    );
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(MY_ANNOUNCEMENTS_QUERY_TIMEOUT_MS);
    await assertion;
  });

  it('passes a request failure through unchanged', async () => {
    const error = new Error('boom');
    await expect(
      loadMyAnnouncementsBounded(() => Promise.reject(error))
    ).rejects.toBe(error);
  });
});

describe('normalizeMyAnnouncementsEnvelope (#1025)', () => {
  it('keeps a list payload as is', () => {
    const rows = [{ id: 'a1' }];
    expect(
      normalizeMyAnnouncementsEnvelope({ success: true, data: rows }).data
    ).toBe(rows);
  });

  it('settles null, missing or non-list data as an empty feed', () => {
    expect(normalizeMyAnnouncementsEnvelope({ data: null }).data).toEqual([]);
    expect(normalizeMyAnnouncementsEnvelope({}).data).toEqual([]);
    expect(normalizeMyAnnouncementsEnvelope(undefined).data).toEqual([]);
    expect(normalizeMyAnnouncementsEnvelope({ data: 'oops' }).data).toEqual(
      []
    );
  });

  it('unwraps a { rows } payload', () => {
    expect(
      normalizeMyAnnouncementsEnvelope({ data: { rows: [{ id: 'a1' }] } }).data
    ).toEqual([{ id: 'a1' }]);
  });
});

describe('shouldRetryMyAnnouncements', () => {
  it('does not retry a timed-out load', () => {
    expect(shouldRetryMyAnnouncements(0, new TimeoutError('Loading', 1))).toBe(
      false
    );
    expect(
      shouldRetryMyAnnouncements(
        0,
        new AxiosError('timeout', AxiosError.ECONNABORTED)
      )
    ).toBe(false);
  });

  it('does not retry a 401', () => {
    const error = new AxiosError(
      'unauthorized',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() }
      }
    );
    expect(shouldRetryMyAnnouncements(0, error)).toBe(false);
  });

  it('retries other failures once', () => {
    const error = new Error('server');
    expect(shouldRetryMyAnnouncements(0, error)).toBe(true);
    expect(shouldRetryMyAnnouncements(1, error)).toBe(false);
  });
});
