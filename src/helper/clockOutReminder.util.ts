import type { GeofenceDistanceUnit } from '@constant/index';

export interface EffectiveClockOutReminderSettings {
  distanceValue: number;
  distanceUnit: GeofenceDistanceUnit;
  hours: number;
}

/** Convert configured distance to meters for clock-out reminder comparison. */
export function geofenceDistanceToMeters(
  value: number,
  unit: GeofenceDistanceUnit
): number {
  if (unit === 'MILES') {
    return value * 1609.344;
  }
  return value * 0.3048;
}

/** @deprecated Use geofenceDistanceToMeters */
export const clockOutReminderDistanceToMeters = geofenceDistanceToMeters;
