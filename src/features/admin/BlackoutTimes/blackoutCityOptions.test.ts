import { describe, expect, it } from 'vitest';

import {
  filterValuesToStateOptions,
  mergeSelectedLocationOptions
} from './blackoutCityOptions';

describe('blackoutCityOptions', () => {
  it('drops values that are invalid for the selected state', () => {
    const options = [
      { label: 'Portland', value: 'Portland' },
      { label: 'Salem', value: 'Salem' }
    ];
    expect(
      filterValuesToStateOptions(['Portland', 'Seattle'], options)
    ).toEqual(['Portland']);
  });

  it('keeps selected values visible even when not in the current option list', () => {
    const merged = mergeSelectedLocationOptions(
      [{ label: 'Portland', value: 'Portland' }],
      ['Portland', 'Legacy City']
    );
    expect(merged.map((option) => option.value)).toEqual([
      'Legacy City',
      'Portland'
    ]);
  });
});
