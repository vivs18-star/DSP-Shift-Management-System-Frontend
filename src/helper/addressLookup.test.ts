import { describe, expect, it } from 'vitest';

import {
  buildStreetAndZipQuery,
  countiesMatch,
  normalizeCityName,
  normalizeCountyName,
  resolveCountyToOptionValue
} from './addressLookupUtils';

describe('normalizeCityName', () => {
  it('expands St. to Saint for comparison', () => {
    expect(normalizeCityName('St. Helens')).toBe(
      normalizeCityName('Saint Helens')
    );
  });
});

describe('normalizeCountyName', () => {
  it('removes a trailing County suffix', () => {
    expect(normalizeCountyName('Franklin County')).toBe('Franklin');
    expect(normalizeCountyName('Los Angeles')).toBe('Los Angeles');
  });
});

describe('countiesMatch', () => {
  it('matches names with and without County suffix', () => {
    expect(countiesMatch('Sangamon County', 'Sangamon')).toBe(true);
  });
});

describe('resolveCountyToOptionValue', () => {
  it('returns the API option when Google sends a shortened county', () => {
    const options = ['Sangamon County', 'Cook County'];
    expect(resolveCountyToOptionValue(options, 'Sangamon')).toBe(
      'Sangamon County'
    );
  });
});

describe('buildStreetAndZipQuery', () => {
  it('builds a US lookup query when street and zip are valid', () => {
    expect(buildStreetAndZipQuery('123 Main St', '43215')).toBe(
      '123 Main St, 43215, USA'
    );
  });

  it('returns empty when zip is incomplete', () => {
    expect(buildStreetAndZipQuery('123 Main St', '4321')).toBe('');
  });
});
