import { describe, expect, it } from 'vitest';

import {
  CurrentShiftQaCrashError,
  getCurrentShiftQaCrashTarget,
  throwIfCurrentShiftQaCrash
} from './currentShiftQaCrash';

describe('getCurrentShiftQaCrashTarget (#1076)', () => {
  it.each(['list', 'form', 'page'])('reads the %s target', (value) => {
    expect(
      getCurrentShiftQaCrashTarget(`?qaCurrentShiftCrash=${value}`, 'testing')
    ).toBe(value);
  });

  it('accepts URLSearchParams and normalises case', () => {
    expect(
      getCurrentShiftQaCrashTarget(
        new URLSearchParams('qaCurrentShiftCrash=LIST'),
        undefined
      )
    ).toBe('list');
  });

  it('is inert without the parameter or with an unknown value', () => {
    expect(getCurrentShiftQaCrashTarget('', 'testing')).toBeNull();
    expect(getCurrentShiftQaCrashTarget(null, 'testing')).toBeNull();
    expect(
      getCurrentShiftQaCrashTarget('?qaCurrentShiftCrash=everything', 'testing')
    ).toBeNull();
  });

  it('is inert in production', () => {
    expect(
      getCurrentShiftQaCrashTarget('?qaCurrentShiftCrash=page', 'production')
    ).toBeNull();
  });
});

describe('throwIfCurrentShiftQaCrash', () => {
  it('throws only for the targeted part', () => {
    expect(() => throwIfCurrentShiftQaCrash('list', 'list')).toThrow(
      CurrentShiftQaCrashError
    );
    expect(() => throwIfCurrentShiftQaCrash('list', 'form')).not.toThrow();
    expect(() => throwIfCurrentShiftQaCrash(null, 'page')).not.toThrow();
  });
});
