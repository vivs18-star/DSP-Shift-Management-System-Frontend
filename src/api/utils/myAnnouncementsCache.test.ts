// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  MY_ANNOUNCEMENTS_CACHE_KEY,
  MY_ANNOUNCEMENTS_CACHE_MAX_AGE_MS,
  clearCachedMyAnnouncements,
  readCachedMyAnnouncements,
  withoutExpiredImageUrls,
  writeCachedMyAnnouncements
} from './myAnnouncementsCache';

const NOW = Date.UTC(2026, 10, 15, 10, 0, 0);
const rows = [{ id: 'a1', title: 'Staff meeting Friday' }];

afterEach(() => {
  clearCachedMyAnnouncements();
});

describe('myAnnouncementsCache (#1055)', () => {
  it('returns the feed saved for the same user', () => {
    writeCachedMyAnnouncements('dsp-1', rows, NOW);
    expect(readCachedMyAnnouncements('dsp-1', NOW + 1_000)).toEqual({
      rows,
      savedAt: NOW
    });
  });

  it('keeps an empty feed (the card shows its empty state at once)', () => {
    writeCachedMyAnnouncements('dsp-1', [], NOW);
    expect(readCachedMyAnnouncements('dsp-1', NOW)?.rows).toEqual([]);
  });

  it('never hands one user the feed saved for another', () => {
    writeCachedMyAnnouncements('dsp-1', rows, NOW);
    expect(readCachedMyAnnouncements('dsp-2', NOW)).toBeNull();
    expect(readCachedMyAnnouncements('', NOW)).toBeNull();
    expect(readCachedMyAnnouncements(undefined, NOW)).toBeNull();
  });

  it('does not save without a user', () => {
    writeCachedMyAnnouncements('', rows, NOW);
    expect(window.sessionStorage.getItem(MY_ANNOUNCEMENTS_CACHE_KEY)).toBeNull();
  });

  it('ignores a feed older than the maximum age', () => {
    writeCachedMyAnnouncements('dsp-1', rows, NOW);
    expect(
      readCachedMyAnnouncements(
        'dsp-1',
        NOW + MY_ANNOUNCEMENTS_CACHE_MAX_AGE_MS + 1
      )
    ).toBeNull();
  });

  it('ignores corrupt or unexpected entries', () => {
    window.sessionStorage.setItem(MY_ANNOUNCEMENTS_CACHE_KEY, '{not json');
    expect(readCachedMyAnnouncements('dsp-1', NOW)).toBeNull();
    window.sessionStorage.setItem(
      MY_ANNOUNCEMENTS_CACHE_KEY,
      JSON.stringify({ userId: 'dsp-1', savedAt: NOW, rows: [{ nope: 1 }] })
    );
    expect(readCachedMyAnnouncements('dsp-1', NOW)).toBeNull();
  });

  it('forgets the feed on clear', () => {
    writeCachedMyAnnouncements('dsp-1', rows, NOW);
    clearCachedMyAnnouncements();
    expect(readCachedMyAnnouncements('dsp-1', NOW)).toBeNull();
  });
});

describe('withoutExpiredImageUrls', () => {
  const signed = (date: string, expires: number) =>
    `https://cdn.example/a.jpg?X-Amz-Date=${date}&X-Amz-Expires=${expires}&X-Amz-Signature=x`;

  it('drops signed image URLs that have expired', () => {
    const [row] = withoutExpiredImageUrls(
      [{ id: 'a1', imageUrl: signed('20261115T080000Z', 900) }],
      NOW
    );
    expect(row.imageUrl).toBeNull();
  });

  it('keeps URLs that are still valid or unsigned', () => {
    const valid = signed('20261115T095900Z', 900);
    const out = withoutExpiredImageUrls(
      [
        { id: 'a1', imageUrl: valid },
        { id: 'a2', imageUrl: 'https://api.example/uploads/a.jpg' },
        { id: 'a3', imageUrl: null }
      ],
      NOW
    );
    expect(out.map((row) => row.imageUrl)).toEqual([
      valid,
      'https://api.example/uploads/a.jpg',
      null
    ]);
  });
});
