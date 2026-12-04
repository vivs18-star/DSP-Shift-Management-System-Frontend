import { useEffect, useRef, useState } from 'react';

import { visitRepository } from '@api/repositories/visit';

import { watchLocation, clearWatch } from '../services/location.service';
import {
  handleLocationUpdate,
  checkTimeBasedNotification,
  checkClockOutReminder
} from '../services/shift-tracking.service';

const SAFE_ZONE_CHECK_MS = 5 * 60 * 1000;

export default function useShiftTracking(
  active: boolean,
  startLat: number,
  startLng: number,
  visitId?: string
) {
  const watchId = useRef<number | null>(null);
  const intervalId = useRef<ReturnType<typeof setInterval> | null>(null);
  const [liveLocation, setLiveLocation] =
    useState<GeolocationCoordinates | null>(null);
  const [distance, setDistance] = useState<number>(0);
  const GEOFENCE_CHECK_FREQUENCY = 1 * 10 * 1000; // M * S * MS

  useEffect(() => {
    if (!active) return;
    let lastLocationCheck = 0;
    let lastSafeZonePing = Date.now();

    // Start location tracking
    watchId.current = watchLocation(async (pos) => {
      const now = new Date().getTime();
      if (now - lastLocationCheck < GEOFENCE_CHECK_FREQUENCY) return;
      lastLocationCheck = now;
      setLiveLocation(pos.coords);
      const newDistance = await handleLocationUpdate(startLat, startLng, pos);
      if (newDistance) {
        setDistance(newDistance);
        lastLocationCheck = now;
      }

      if (
        visitId &&
        Number.isFinite(pos.coords.latitude) &&
        Number.isFinite(pos.coords.longitude) &&
        now - lastSafeZonePing >= SAFE_ZONE_CHECK_MS
      ) {
        lastSafeZonePing = now;
        void visitRepository
          .checkSafeZoneLocation(visitId, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          })
          .catch(() => {
            lastSafeZonePing = now - SAFE_ZONE_CHECK_MS + 30_000;
          });
      }
    });

    // Start time-based check (every 10 seconds to catch the 1-minute mark)
    intervalId.current = setInterval(() => {
      checkTimeBasedNotification();
      void checkClockOutReminder();
    }, 10000);

    return () => {
      if (watchId.current !== null) {
        clearWatch(watchId.current);
      }
      if (intervalId.current) {
        clearInterval(intervalId.current);
      }
    };
  }, [active, startLat, startLng, visitId]);

  return { liveLocation, distance };
}
