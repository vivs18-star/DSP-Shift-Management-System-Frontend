import { describe, expect, it } from 'vitest';

import { normalizeAddressSuggestion } from './addressSuggestion';

describe('normalizeAddressSuggestion', () => {
  it('keeps split street and locality lines when the API supplies them', () => {
    expect(
      normalizeAddressSuggestion(
        {
          id: 'place-1',
          address: '123 Main Street, Queens, NY, USA',
          primary: '123 Main Street',
          secondary: 'Queens, NY, USA'
        },
        0
      )
    ).toEqual({
      id: 'place-1',
      address: '123 Main Street, Queens, NY, USA',
      primary: '123 Main Street',
      secondary: 'Queens, NY, USA'
    });
  });

  it('derives both lines from an address-only payload', () => {
    expect(
      normalizeAddressSuggestion(
        { id: 'place-1', address: '123 Main Street, Queens, NY, USA' },
        0
      )
    ).toEqual({
      id: 'place-1',
      address: '123 Main Street, Queens, NY, USA',
      primary: '123 Main Street',
      secondary: 'Queens, NY, USA'
    });
  });

  it('falls back to a generated id when one is missing', () => {
    expect(normalizeAddressSuggestion({ address: '500 Oak Ave' }, 2)?.id).toBe(
      '500 Oak Ave-2'
    );
  });

  it('drops entries that carry no address text', () => {
    expect(normalizeAddressSuggestion({ id: 'empty' }, 0)).toBeNull();
  });
});
