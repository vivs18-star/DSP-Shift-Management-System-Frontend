import { describe, expect, it, vi } from 'vitest';

import {
  LocationGateError,
  getCurrentPositionOrThrow,
  getLocationGateMessage,
  queryGeolocationPermissionState
} from './location.service';

const buildPosition = (
  overrides: Partial<GeolocationCoordinates> = {}
): GeolocationPosition =>
  ({
    coords: {
      latitude: 12.34,
      longitude: 56.78,
      accuracy: 15,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      ...overrides
    },
    timestamp: Date.now()
  }) as GeolocationPosition;

describe('getCurrentPositionOrThrow', () => {
  it('resolves with lat/long/accuracy when geolocation succeeds', async () => {
    const geolocation = {
      getCurrentPosition: vi.fn((success: PositionCallback) => {
        success(buildPosition());
      })
    };

    const result = await getCurrentPositionOrThrow(
      geolocation as unknown as Geolocation
    );

    expect(result).toEqual({ latitude: 12.34, longitude: 56.78, accuracy: 15 });
  });

  it('rejects with PERMISSION_DENIED and creates no position when the user denies access', async () => {
    const geolocation = {
      getCurrentPosition: vi.fn(
        (_success: PositionCallback, error?: PositionErrorCallback) => {
          error?.({
            code: 1,
            message: 'User denied Geolocation',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3
          } as GeolocationPositionError);
        }
      )
    };

    await expect(
      getCurrentPositionOrThrow(geolocation as unknown as Geolocation)
    ).rejects.toMatchObject({ reason: 'PERMISSION_DENIED' });
  });

  it('rejects with UNAVAILABLE when the device fails to resolve a position', async () => {
    const geolocation = {
      getCurrentPosition: vi.fn(
        (_success: PositionCallback, error?: PositionErrorCallback) => {
          error?.({
            code: 2,
            message: 'Position unavailable',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3
          } as GeolocationPositionError);
        }
      )
    };

    await expect(
      getCurrentPositionOrThrow(geolocation as unknown as Geolocation)
    ).rejects.toMatchObject({ reason: 'UNAVAILABLE' });
  });

  it('rejects with UNSUPPORTED when geolocation is not available on the device', async () => {
    await expect(getCurrentPositionOrThrow(undefined)).rejects.toBeInstanceOf(
      LocationGateError
    );
    await expect(getCurrentPositionOrThrow(undefined)).rejects.toMatchObject({
      reason: 'UNSUPPORTED'
    });
  });

  it('rejects with UNAVAILABLE when the browser never returns a position', async () => {
    vi.useFakeTimers();
    const geolocation = {
      getCurrentPosition: vi.fn()
    };

    const pending = getCurrentPositionOrThrow(
      geolocation as unknown as Geolocation,
      { enableHighAccuracy: false, timeout: 1000, maximumAge: 0 }
    );

    const expectation = expect(pending).rejects.toMatchObject({
      reason: 'UNAVAILABLE'
    });
    await vi.advanceTimersByTimeAsync(4000);
    await expectation;
    vi.useRealTimers();
  });
});

describe('getLocationGateMessage', () => {
  it('returns a distinct, non-empty message per failure reason', () => {
    const denied = getLocationGateMessage(
      new LocationGateError('PERMISSION_DENIED', 'x')
    );
    const unsupported = getLocationGateMessage(
      new LocationGateError('UNSUPPORTED', 'x')
    );
    const unavailable = getLocationGateMessage(
      new LocationGateError('UNAVAILABLE', 'x')
    );

    expect(denied).toBeTruthy();
    expect(unsupported).toBeTruthy();
    expect(unavailable).toBeTruthy();
    expect(new Set([denied, unsupported, unavailable]).size).toBe(3);
  });

  it('falls back to a generic message for non-LocationGateError values', () => {
    expect(getLocationGateMessage(new Error('boom'))).toBeTruthy();
  });
});

describe('queryGeolocationPermissionState', () => {
  it('returns unknown when Permissions API is unavailable', async () => {
    expect(await queryGeolocationPermissionState(undefined)).toBe('unknown');
  });

  it('maps PermissionStatus.state when query succeeds', async () => {
    const permissions = {
      query: vi.fn(async () => ({ state: 'denied' as PermissionState }))
    };
    expect(
      await queryGeolocationPermissionState(
        permissions as unknown as Permissions
      )
    ).toBe('denied');
  });

  it('returns unknown when query throws', async () => {
    const permissions = {
      query: vi.fn(async () => {
        throw new Error('not allowed');
      })
    };
    expect(
      await queryGeolocationPermissionState(
        permissions as unknown as Permissions
      )
    ).toBe('unknown');
  });
});
