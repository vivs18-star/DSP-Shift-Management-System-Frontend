import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCityStateFromZipCode } from './addressLookup';

vi.mock('@api/repositories/addressAutocomplete', () => ({
  addressAutocompleteRepository: {
    geocodeByZip: vi.fn(),
    suggest: vi.fn(),
    details: vi.fn()
  }
}));

describe('fetchCityStateFromZipCode county enrichment', () => {
  beforeEach(() => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockReset();
    vi.mocked(addressAutocompleteRepository.suggest).mockReset();
    vi.mocked(addressAutocompleteRepository.details).mockReset();
  });

  it('returns county from geocode when Google includes level_2 (97051)', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: 'St Helens, OR 97051, USA',
      street: 'St Helens',
      city: 'St. Helens',
      state: 'Oregon',
      postalCode: '97051',
      country: 'US',
      county: 'Columbia County'
    });

    await expect(fetchCityStateFromZipCode('97051')).resolves.toEqual({
      city: 'St. Helens',
      state: 'Oregon',
      county: 'Columbia County'
    });
    expect(addressAutocompleteRepository.suggest).not.toHaveBeenCalled();
  });

  it('fills county from Places when ZIP geocode omits it (79539)', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: "O'Brien, TX 79539, USA",
      street: "O'Brien",
      city: "O'Brien",
      state: 'Texas',
      postalCode: '79539',
      country: 'US'
    });
    vi.mocked(addressAutocompleteRepository.suggest).mockResolvedValue([
      {
        id: 'place-tx',
        address: "O'Brien, TX 79539, USA",
        primary: "O'Brien",
        secondary: 'TX 79539, USA'
      }
    ]);
    vi.mocked(addressAutocompleteRepository.details).mockResolvedValue({
      address: "O'Brien, TX 79539, USA",
      street: "O'Brien",
      city: "O'Brien",
      state: 'Texas',
      postalCode: '79539',
      country: 'US',
      county: 'Haskell County'
    });

    await expect(fetchCityStateFromZipCode('79539')).resolves.toEqual({
      city: "O'Brien",
      state: 'Texas',
      county: 'Haskell County'
    });
  });
});
