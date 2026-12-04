export function watchLocation(onUpdate: (pos: GeolocationPosition) => void) {
  return navigator.geolocation.watchPosition(onUpdate, () => undefined, {
    enableHighAccuracy: true,
    maximumAge: 30000,
    timeout: 20000
  });
}

export function clearWatch(id: number) {
  navigator.geolocation.clearWatch(id);
}

export type LocationCoords = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

export type LocationGateReason =
  | 'PERMISSION_DENIED'
  | 'UNAVAILABLE'
  | 'UNSUPPORTED';

/**
 * Thrown by `getCurrentPositionOrThrow` so callers can gate visit creation on a
 * specific failure reason (denied vs. unsupported vs. transient) rather than a
 * generic error.
 */
export class LocationGateError extends Error {
  reason: LocationGateReason;

  constructor(reason: LocationGateReason, message: string) {
    super(message);
    this.name = 'LocationGateError';
    this.reason = reason;
  }
}

type GeolocationLike = {
  getCurrentPosition: Geolocation['getCurrentPosition'];
};

const DEFAULT_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0
};

/** Faster probe for the clock-in permission gate (not the final locate step). */
export const LOCATION_GATE_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 8000,
  maximumAge: 60_000
};

/**
 * Pure(ish) wrapper around `navigator.geolocation.getCurrentPosition` that
 * resolves with coordinates on success or rejects with a `LocationGateError`
 * on denial/failure/unsupported — never resolves with a "fake" location.
 * `geolocation` is injectable so this can be unit tested without a real
 * browser/device (and without touching IndexedDB).
 */
export type GeolocationPermissionState =
  | 'granted'
  | 'prompt'
  | 'denied'
  | 'unknown';

/**
 * Reads the Permissions API geolocation state when available. Returns
 * `unknown` on browsers that do not expose it (caller should still attempt
 * `getCurrentPosition`).
 */
export async function queryGeolocationPermissionState(
  permissions: Pick<Permissions, 'query'> | undefined = typeof navigator !==
  'undefined'
    ? navigator.permissions
    : undefined
): Promise<GeolocationPermissionState> {
  if (!permissions || typeof permissions.query !== 'function') {
    return 'unknown';
  }

  try {
    const status = await permissions.query({
      name: 'geolocation' as PermissionName
    });
    if (
      status.state === 'granted' ||
      status.state === 'prompt' ||
      status.state === 'denied'
    ) {
      return status.state;
    }
  } catch {
    /* Safari / older browsers may reject geolocation permission queries. */
  }
  return 'unknown';
}

export function getCurrentPositionOrThrow(
  geolocation: GeolocationLike | undefined = typeof navigator !== 'undefined'
    ? navigator.geolocation
    : undefined,
  options: PositionOptions = DEFAULT_POSITION_OPTIONS
): Promise<LocationCoords> {
  if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
    return Promise.reject(
      new LocationGateError(
        'UNSUPPORTED',
        'Location services are not supported on this device.'
      )
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const hardTimeoutMs =
      Math.max(
        options.timeout ?? DEFAULT_POSITION_OPTIONS.timeout ?? 10000,
        1000
      ) + 2000;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(
        new LocationGateError(
          'UNAVAILABLE',
          'Timed out while waiting for your current location.'
        )
      );
    }, hardTimeoutMs);

    geolocation.getCurrentPosition(
      (position) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error.code === error.PERMISSION_DENIED) {
          reject(
            new LocationGateError(
              'PERMISSION_DENIED',
              'Location permission was denied.'
            )
          );
          return;
        }
        reject(
          new LocationGateError(
            'UNAVAILABLE',
            error.message || 'Unable to determine your current location.'
          )
        );
      },
      options
    );
  });
}

export function getLocationGateMessage(error: unknown): string {
  if (error instanceof LocationGateError) {
    switch (error.reason) {
      case 'PERMISSION_DENIED':
        return 'Location access is required to clock in. Please enable location permissions for this site and try again.';
      case 'UNSUPPORTED':
        return 'Location services are not supported on this device. Clock-in requires location.';
      default:
        return 'Unable to determine your current location. Please check your device location settings and try again.';
    }
  }
  return 'Location is required to clock in. Please enable location and try again.';
}

export function locationGateMessageKey(error: unknown): string {
  if (error instanceof LocationGateError) {
    switch (error.reason) {
      case 'PERMISSION_DENIED':
        return 'clockInWizard.locationDenied';
      case 'UNSUPPORTED':
        return 'clockInWizard.locationUnsupported';
      default:
        return 'clockInWizard.locationUnavailable';
    }
  }
  return 'clockInWizard.locationRequired';
}

/** i18n key when Permissions API reports a hard browser block (no re-prompt). */
export function locationBlockedMessageKey(): string {
  return 'clockInWizard.locationBlocked';
}
