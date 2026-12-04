import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  lookupAddressDetailsForValidation,
  lookupStreetAddressDetailsForValidation,
  validateAddressZipCityState
} from './addressLookup';

vi.mock('@api/repositories/addressAutocomplete', () => ({
  addressAutocompleteRepository: {
    geocodeByZip: vi.fn(),
    suggest: vi.fn(),
    details: vi.fn()
  }
}));

describe('lookupAddressDetailsForValidation', () => {
  beforeEach(() => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockReset();
    vi.mocked(addressAutocompleteRepository.suggest).mockReset();
    vi.mocked(addressAutocompleteRepository.details).mockReset();
  });

  it('uses ZIP geocode only and ignores street when validating city for a zip', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: 'St Helens, OR 97051, USA',
      street: 'St Helens',
      city: 'St. Helens',
      state: 'Oregon',
      postalCode: '97051',
      country: 'US',
      county: 'Columbia County'
    });

    const result = await lookupAddressDetailsForValidation(
      '35521 Portland View Drive',
      '97051'
    );

    expect(result?.city).toBe('St. Helens');
    expect(addressAutocompleteRepository.suggest).not.toHaveBeenCalled();
  });

  it('does not accept a places result whose postal code does not match the zip', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue(
      null
    );
    vi.mocked(addressAutocompleteRepository.suggest).mockResolvedValue([
      {
        id: 'place-1',
        address: 'Agate Beach, OR, USA',
        primary: 'Agate Beach',
        secondary: 'OR, USA'
      }
    ]);
    vi.mocked(addressAutocompleteRepository.details).mockResolvedValue({
      address: 'Agate Beach, OR, USA',
      street: 'Agate Beach',
      city: 'Agate Beach',
      state: 'Oregon',
      postalCode: '97365',
      country: 'US'
    });

    const result = await lookupAddressDetailsForValidation(
      '35521 Portland View Drive',
      '97051'
    );

    expect(result).toBeNull();
  });
});

describe('validateAddressZipCityState', () => {
  beforeEach(() => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockReset();
    vi.mocked(addressAutocompleteRepository.suggest).mockReset();
    vi.mocked(addressAutocompleteRepository.details).mockReset();
  });

  it('rejects a city that does not match the ZIP geocode result', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: 'Happy Valley, OR 97086, USA',
      street: 'Happy Valley',
      city: 'Happy Valley',
      state: 'Oregon',
      postalCode: '97086',
      country: 'US'
    });

    const result = await validateAddressZipCityState(
      {
        street: '123 Main St',
        zip: '97086',
        city: 'Portland',
        state: 'Oregon'
      },
      (value) => value ?? ''
    );

    expect(result.blockingMessage).toBe(
      'Invalid city for the provided Zip code'
    );
    expect(result.fieldErrors.city).toBe(
      'Invalid city for the provided Zip code'
    );
  });

  it('does not treat a house-number hit as the city for that ZIP', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: '97104 Usage Ln, Irrigon, OR 97844, USA',
      street: '97104 Usage Lane',
      city: 'Irrigon',
      state: 'Oregon',
      postalCode: '97844',
      country: 'US',
      county: 'Morrow County'
    });
    vi.mocked(addressAutocompleteRepository.suggest).mockResolvedValue([]);

    const result = await validateAddressZipCityState(
      {
        street: '100 Main St',
        zip: '97104',
        city: 'Sherwood',
        state: 'Oregon'
      },
      (value) => value ?? ''
    );

    expect(result.blockingMessage).toBe('ZIP code was not found');
    expect(result.fieldErrors.zip).toBe('ZIP code was not found');
    expect(result.fieldErrors.city).toBeUndefined();
  });

  it('accepts when city and state match the ZIP geocode result', async () => {
    vi.mocked(addressAutocompleteRepository.geocodeByZip).mockResolvedValue({
      address: 'Happy Valley, OR 97086, USA',
      street: 'Happy Valley',
      city: 'Happy Valley',
      state: 'Oregon',
      postalCode: '97086',
      country: 'US'
    });

    const result = await validateAddressZipCityState(
      {
        zip: '97086',
        city: 'Happy Valley',
        state: 'Oregon'
      },
      (value) => value ?? ''
    );

    expect(result.blockingMessage).toBeNull();
    expect(result.fieldErrors).toEqual({});
  });
});

describe('lookupStreetAddressDetailsForValidation', () => {
  beforeEach(() => {
    vi.mocked(addressAutocompleteRepository.suggest).mockReset();
    vi.mocked(addressAutocompleteRepository.details).mockReset();
  });

  it('resolves street and zip for address-level checks', async () => {
    vi.mocked(addressAutocompleteRepository.suggest).mockResolvedValue([
      {
        id: 'place-street',
        address: '35521 Portland View Drive, St Helens, OR 97051, USA',
        primary: '35521 Portland View Drive',
        secondary: 'St Helens, OR 97051, USA'
      }
    ]);
    vi.mocked(addressAutocompleteRepository.details).mockResolvedValue({
      address: '35521 Portland View Drive, St Helens, OR 97051, USA',
      street: '35521 Portland View Drive',
      city: 'St. Helens',
      state: 'Oregon',
      postalCode: '97051',
      country: 'US'
    });

    const result = await lookupStreetAddressDetailsForValidation(
      '35521 Portland View Drive',
      '97051'
    );

    expect(result?.city).toBe('St. Helens');
  });
});
