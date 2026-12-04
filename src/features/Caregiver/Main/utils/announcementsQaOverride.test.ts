// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
  ANNOUNCEMENTS_QA_STATE_STORAGE_KEY,
  getAnnouncementsQaOverride,
  isAnnouncementsQaClearRequest,
  readAnnouncementsQaOverride
} from './announcementsQaOverride';

const param = (value: string) => `?qaAnnouncementsState=${value}`;

describe('getAnnouncementsQaOverride (#1025)', () => {
  it('reads empty and error from the query string', () => {
    expect(getAnnouncementsQaOverride(param('empty'), 'testing')).toBe('empty');
    expect(getAnnouncementsQaOverride(param('ERROR'), 'staging')).toBe('error');
    expect(getAnnouncementsQaOverride(param('empty'), undefined)).toBe('empty');
  });

  it('reads slow and loading from the query string (#1039)', () => {
    expect(getAnnouncementsQaOverride(param('slow'), 'testing')).toBe('slow');
    expect(getAnnouncementsQaOverride(param('Loading'), 'staging')).toBe(
      'loading'
    );
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=slow', 'testing')
    ).toBe('slow');
    expect(getAnnouncementsQaOverride('?announcements=loading', 'testing')).toBe(
      'loading'
    );
  });

  it('ignores missing or unknown values', () => {
    expect(getAnnouncementsQaOverride('', 'testing')).toBeNull();
    expect(getAnnouncementsQaOverride(undefined, 'testing')).toBeNull();
    expect(getAnnouncementsQaOverride(param('bogus'), 'testing')).toBeNull();
    expect(getAnnouncementsQaOverride('?other=empty', 'testing')).toBeNull();
  });

  it('accepts the short ?qaAnnouncements= alias (#1033)', () => {
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=empty', 'testing')
    ).toBe('empty');
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=Error', undefined)
    ).toBe('error');
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=bogus', 'testing')
    ).toBeNull();
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=empty', 'production')
    ).toBeNull();
  });

  it('prefers the full parameter name when both are present', () => {
    expect(
      getAnnouncementsQaOverride(
        '?qaAnnouncementsState=error&qaAnnouncements=empty',
        'testing'
      )
    ).toBe('error');
    expect(
      getAnnouncementsQaOverride(
        '?qaAnnouncements=error&announcements=empty',
        'testing'
      )
    ).toBe('error');
  });

  it('accepts the bare ?announcements= spelling used by QA tours (#1036)', () => {
    expect(getAnnouncementsQaOverride('?announcements=empty', 'testing')).toBe(
      'empty'
    );
    expect(
      getAnnouncementsQaOverride('?announcements=ERROR', 'staging')
    ).toBe('error');
    expect(
      getAnnouncementsQaOverride('?announcements=bogus', 'testing')
    ).toBeNull();
    expect(
      getAnnouncementsQaOverride('?announcements=empty', 'production')
    ).toBeNull();
  });

  it('falls back to the stored value when no parameter is set (#1039)', () => {
    expect(getAnnouncementsQaOverride('', 'testing', 'error')).toBe('error');
    expect(getAnnouncementsQaOverride(undefined, 'testing', ' SLOW ')).toBe(
      'slow'
    );
    expect(getAnnouncementsQaOverride('', 'testing', 'bogus')).toBeNull();
    expect(getAnnouncementsQaOverride('', 'testing', null)).toBeNull();
    // The URL wins over the stored value.
    expect(getAnnouncementsQaOverride(param('empty'), 'testing', 'error')).toBe(
      'empty'
    );
    expect(
      getAnnouncementsQaOverride('', 'production', 'error')
    ).toBeNull();
  });

  it('is inert in production builds', () => {
    expect(getAnnouncementsQaOverride(param('empty'), 'production')).toBeNull();
    expect(getAnnouncementsQaOverride(param('error'), 'Production')).toBeNull();
    expect(getAnnouncementsQaOverride(param('slow'), 'production')).toBeNull();
  });

  it('switches the override off with ?qaAnnouncements=off, ignoring storage (#1045)', () => {
    expect(
      getAnnouncementsQaOverride('?qaAnnouncements=off', 'testing', 'slow')
    ).toBeNull();
    expect(
      getAnnouncementsQaOverride(param('clear'), 'testing', 'error')
    ).toBeNull();
    expect(
      getAnnouncementsQaOverride('?announcements=none', 'testing', 'loading')
    ).toBeNull();
    expect(getAnnouncementsQaOverride('', 'testing', 'off')).toBeNull();
    expect(isAnnouncementsQaClearRequest('?qaAnnouncements=OFF')).toBe(true);
    expect(isAnnouncementsQaClearRequest('?qaAnnouncements=error')).toBe(false);
    expect(isAnnouncementsQaClearRequest('')).toBe(false);
  });

  it('removes the stored state when the URL asks for off (#1045)', () => {
    window.localStorage.setItem(ANNOUNCEMENTS_QA_STATE_STORAGE_KEY, 'slow');
    window.history.replaceState(null, '', '/dsp/main?qaAnnouncements=off');
    try {
      expect(readAnnouncementsQaOverride()).toBeNull();
      expect(
        window.localStorage.getItem(ANNOUNCEMENTS_QA_STATE_STORAGE_KEY)
      ).toBeNull();
    } finally {
      window.localStorage.removeItem(ANNOUNCEMENTS_QA_STATE_STORAGE_KEY);
      window.history.replaceState(null, '', '/');
    }
  });
});
