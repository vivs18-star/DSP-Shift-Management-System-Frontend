import { describe, expect, it } from 'vitest';

import {
  toSafeZoneMapMarkers,
  type ClientSafeZone
} from './safeZones.constants';

const zone = (
  overrides: Partial<ClientSafeZone> & Pick<ClientSafeZone, 'id' | 'label'>
): ClientSafeZone => ({
  address: '123 Main St',
  latitude: 40.7,
  longitude: -74,
  ...overrides
});

describe('toSafeZoneMapMarkers', () => {
  it('includes the primary pin first, then labeled zones', () => {
    expect(
      toSafeZoneMapMarkers(
        [
          zone({
            id: 'school',
            label: 'School',
            latitude: 40.71,
            longitude: -73.99
          })
        ],
        { latitude: 40.7, longitude: -74, label: 'Primary address' }
      )
    ).toEqual([
      {
        id: 'primary',
        lat: 40.7,
        lng: -74,
        label: 'Primary address'
      },
      {
        id: 'school',
        lat: 40.71,
        lng: -73.99,
        label: 'School'
      }
    ]);
  });

  it('skips pins without coordinates', () => {
    expect(
      toSafeZoneMapMarkers([
        zone({ id: 'home', label: 'Home' }),
        zone({
          id: 'missing',
          label: 'Library',
          latitude: Number.NaN,
          longitude: Number.NaN
        })
      ])
    ).toEqual([{ id: 'home', lat: 40.7, lng: -74, label: 'Home' }]);
  });
});
