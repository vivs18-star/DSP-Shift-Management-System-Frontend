import { describe, expect, it } from 'vitest';

import {
  mergeMultiSelectOptions,
  multiSelectValueOptions
} from './mergeMultiSelectOptions';

describe('mergeMultiSelectOptions', () => {
  it('returns loaded options unchanged when nothing is selected', () => {
    const loaded = [{ value: 'a', label: 'A' }];
    expect(mergeMultiSelectOptions(loaded, [])).toBe(loaded);
  });

  it('returns loaded options unchanged when all selections exist', () => {
    const loaded = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' }
    ];
    expect(mergeMultiSelectOptions(loaded, ['a'])).toBe(loaded);
  });

  it('appends synthesized options for missing selected values', () => {
    const loaded = [{ value: 'a', label: 'A' }];
    expect(mergeMultiSelectOptions(loaded, ['a', 'gone'])).toEqual([
      { value: 'a', label: 'A' },
      { value: 'gone', label: 'gone' }
    ]);
  });

  it('uses resolveMissingLabel for synthesized entries', () => {
    const loaded: { value: string; label: string }[] = [];
    expect(mergeMultiSelectOptions(loaded, ['user-1'], (id) => id)).toEqual([
      { value: 'user-1', label: 'user-1' }
    ]);
  });
});

describe('multiSelectValueOptions', () => {
  it('preserves selection order from merged options', () => {
    const options = [
      { value: 'b', label: 'B' },
      { value: 'a', label: 'A' }
    ];
    expect(multiSelectValueOptions(options, ['a', 'b'])).toEqual([
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' }
    ]);
  });

  it('includes synthesized options while loaded list is empty', () => {
    const options = mergeMultiSelectOptions([], ['stale'], (v) => v);
    expect(multiSelectValueOptions(options, ['stale'])).toEqual([
      { value: 'stale', label: 'stale' }
    ]);
  });
});
