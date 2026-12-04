import { describe, expect, it } from 'vitest';

import { formatPlaceAddress, type PlaceLike } from './formatPlaceAddress';

const place = (overrides: PlaceLike = {}): PlaceLike => ({
  formatted_address: '1600 Amphitheatre Parkway, Mountain View, CA 94043, USA',
  address_components: [
    { long_name: '1600', short_name: '1600', types: ['street_number'] },
    {
      long_name: 'Amphitheatre Parkway',
      short_name: 'Amphitheatre Pkwy',
      types: ['route']
    },
    {
      long_name: 'Mountain View',
      short_name: 'Mountain View',
      types: ['locality']
    },
    {
      long_name: 'California',
      short_name: 'CA',
      types: ['administrative_area_level_1']
    },
    { long_name: '94043', short_name: '94043', types: ['postal_code'] },
    { long_name: 'United States', short_name: 'US', types: ['country'] }
  ],
  geometry: {
    location: {
      lat: () => 37.422,
      lng: () => -122.084
    }
  },
  ...overrides
});

describe('formatPlaceAddress', () => {
  it('prefers formatted_address and reads geometry', () => {
    expect(formatPlaceAddress(place())).toEqual({
      address: '1600 Amphitheatre Parkway, Mountain View, CA 94043, USA',
      latitude: 37.422,
      longitude: -122.084
    });
  });

  it('composes street, city, state, ZIP and country when formatted_address is missing', () => {
    expect(
      formatPlaceAddress(
        place({
          formatted_address: '',
          geometry: undefined
        })
      )
    ).toEqual({
      address: '1600 Amphitheatre Pkwy, Mountain View, CA 94043, United States'
    });
  });

  it('includes a unit and ZIP+4 suffix from address components', () => {
    expect(
      formatPlaceAddress(
        place({
          formatted_address: undefined,
          address_components: [
            { long_name: '12', short_name: '12', types: ['street_number'] },
            {
              long_name: 'Main Street',
              short_name: 'Main St',
              types: ['route']
            },
            { long_name: '4B', short_name: '4B', types: ['subpremise'] },
            { long_name: 'Queens', short_name: 'Queens', types: ['locality'] },
            {
              long_name: 'New York',
              short_name: 'NY',
              types: ['administrative_area_level_1']
            },
            { long_name: '11101', short_name: '11101', types: ['postal_code'] },
            {
              long_name: '1234',
              short_name: '1234',
              types: ['postal_code_suffix']
            },
            { long_name: 'United States', short_name: 'US', types: ['country'] }
          ],
          geometry: undefined
        })
      )
    ).toEqual({
      address: '12 Main St 4B, Queens, NY 11101-1234, United States'
    });
  });

  it('returns null when the place has no usable address', () => {
    expect(formatPlaceAddress({})).toBeNull();
  });
});
