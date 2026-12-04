// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
  clearStoredFormsQaOverride,
  FORMS_QA_STATE_STORAGE_KEY,
  getFormsQaOverride,
  isFormsQaClearRequest,
  readFormsQaOverride
} from './formsQaOverride';

describe('getFormsQaOverride (#1056)', () => {
  it('reads empty, error and loading from the query string', () => {
    expect(getFormsQaOverride('?qaFormsState=empty', 'testing')).toBe('empty');
    expect(getFormsQaOverride('?qaFormsState=ERROR', 'staging')).toBe('error');
    expect(getFormsQaOverride('?qaForms=loading', undefined)).toBe('loading');
  });

  it('ignores missing or unknown values', () => {
    expect(getFormsQaOverride('', 'testing')).toBeNull();
    expect(getFormsQaOverride(undefined, 'testing')).toBeNull();
    expect(getFormsQaOverride('?qaFormsState=bogus', 'testing')).toBeNull();
  });

  it('falls back to the stored value, the URL winning', () => {
    expect(getFormsQaOverride('', 'testing', 'error')).toBe('error');
    expect(getFormsQaOverride('?qaForms=empty', 'testing', 'error')).toBe(
      'empty'
    );
    expect(getFormsQaOverride('?qaForms=off', 'testing', 'error')).toBeNull();
  });

  it('is inert in production builds', () => {
    expect(getFormsQaOverride('?qaFormsState=error', 'production')).toBeNull();
    expect(getFormsQaOverride('', 'Production', 'error')).toBeNull();
  });

  it('recognises off requests', () => {
    expect(isFormsQaClearRequest('?qaForms=OFF')).toBe(true);
    expect(isFormsQaClearRequest('?qaForms=error')).toBe(false);
  });

  it('removes the stored state when the URL asks for off', () => {
    window.localStorage.setItem(FORMS_QA_STATE_STORAGE_KEY, 'error');
    window.history.replaceState(null, '', '/dsp/forms?qaForms=off');
    try {
      expect(readFormsQaOverride()).toBeNull();
      expect(window.localStorage.getItem(FORMS_QA_STATE_STORAGE_KEY)).toBeNull();
    } finally {
      window.localStorage.removeItem(FORMS_QA_STATE_STORAGE_KEY);
      window.history.replaceState(null, '', '/');
    }
  });

  it('clearStoredFormsQaOverride forgets the stored state', () => {
    window.localStorage.setItem(FORMS_QA_STATE_STORAGE_KEY, 'empty');
    clearStoredFormsQaOverride();
    expect(window.localStorage.getItem(FORMS_QA_STATE_STORAGE_KEY)).toBeNull();
  });
});
