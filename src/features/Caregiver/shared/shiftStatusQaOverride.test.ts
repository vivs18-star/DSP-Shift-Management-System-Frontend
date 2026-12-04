// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  getShiftStatusQaOverride,
  readShiftStatusQaOverride,
  SHIFT_STATUS_QA_STORAGE_KEY
} from './shiftStatusQaOverride';

afterEach(() => {
  window.localStorage.removeItem(SHIFT_STATUS_QA_STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

describe('getShiftStatusQaOverride (#1122)', () => {
  it('reads error and loading from the query string', () => {
    expect(getShiftStatusQaOverride('?qaShiftStatus=error', 'testing')).toBe(
      'error'
    );
    expect(getShiftStatusQaOverride('?qaShiftStatus=LOADING', 'staging')).toBe(
      'loading'
    );
  });

  it('ignores missing or unknown values', () => {
    expect(getShiftStatusQaOverride('', 'testing')).toBeNull();
    expect(getShiftStatusQaOverride('?qaShiftStatus=bogus', 'testing')).toBeNull();
  });

  it('falls back to storage, and off wins over storage', () => {
    expect(getShiftStatusQaOverride('', 'testing', 'error')).toBe('error');
    expect(
      getShiftStatusQaOverride('?qaShiftStatus=off', 'testing', 'error')
    ).toBeNull();
  });

  it('is inert in production builds', () => {
    expect(
      getShiftStatusQaOverride('?qaShiftStatus=error', 'production')
    ).toBeNull();
    expect(getShiftStatusQaOverride('', 'Production', 'loading')).toBeNull();
  });
});

describe('readShiftStatusQaOverride (#1122)', () => {
  it('remembers the URL value and forgets it with off', () => {
    window.history.replaceState(null, '', '/dsp/main?qaShiftStatus=error');
    expect(readShiftStatusQaOverride()).toBe('error');
    expect(window.localStorage.getItem(SHIFT_STATUS_QA_STORAGE_KEY)).toBe(
      'error'
    );

    window.history.replaceState(null, '', '/dsp/main');
    expect(readShiftStatusQaOverride()).toBe('error');

    window.history.replaceState(null, '', '/dsp/main?qaShiftStatus=off');
    expect(readShiftStatusQaOverride()).toBeNull();
    expect(window.localStorage.getItem(SHIFT_STATUS_QA_STORAGE_KEY)).toBeNull();
  });

  it('returns null without any switch', () => {
    expect(readShiftStatusQaOverride()).toBeNull();
  });
});
