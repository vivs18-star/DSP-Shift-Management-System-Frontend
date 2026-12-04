import { useEffect, useRef } from 'react';

import { visitRepository } from '@api/repositories/visit';
import { NOTIFICATION_EVENTS } from '@constant/index';
import { geofenceDistanceToMeters } from '@helper/clockOutReminder.util';
import { distanceInMeters } from '@helper/distance.service';
import { notify } from '@helper/notify';

import { getSystemSetting } from '@/db';

import {
  ShiftTrackingContext,
  type ShiftTrackingContextType
} from './shiftTrackingContext';

export {
  useShiftTracking,
  useShiftTrackingSafe
} from './shiftTrackingContext';
const buffer: { lat: number; lng: number; accuracy: number }[] = [];

export type Coordinates = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

export type ShiftState = {
  shiftId: string;
  startTime: number;
  startLocation: Coordinates | null;
  geofenceViolated: boolean;
  lastNotificationTime: number;
};

const WINDOW_SIZE = 7; // number of GPS points to smooth
const MAX_ACCURACY = 50;
const SAFE_ZONE_CHECK_MS = 5 * 60 * 1000;

export const ShiftTrackingProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const activeShifts = useRef<Map<string, ShiftState>>(new Map());
  const watchIdRef = useRef<number | null>(null);
  const geoTollerance = useRef<number>(0);
  const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const safeZoneTimersRef = useRef<Map<string, number>>(new Map());

  // Load geofence tolerance once on mount — no GPS watch started here.
  // GPS tracking starts lazily in startShiftTracking and stops when no shifts are active.
  useEffect(() => {
    const getGeoTollerance = async () => {
      const value = Number(
        ((await getSystemSetting('geofenceTolerance')) as number) || 328.084
      );
      const unit =
        ((await getSystemSetting('geofenceToleranceUnit')) as
          | 'MILES'
          | 'FEET'
          | null) ?? 'FEET';
      geoTollerance.current = geofenceDistanceToMeters(value, unit);
    };
    getGeoTollerance();

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      safeZoneTimersRef.current.forEach((timer) => window.clearInterval(timer));
      safeZoneTimersRef.current.clear();
    };
  }, []);

  const startGpsWatch = () => {
    if (watchIdRef.current !== null || !navigator.geolocation) return;
    watchIdRef.current = navigator.geolocation.watchPosition(
      handleLocationUpdate,
      // Suppress console noise — GPS errors are expected on desktop / non-GPS contexts
      () => {},
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000
      }
    );
  };

  const stopGpsWatch = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  const getWeightedMeanLocation = (): Coordinates => {
    let sumLat = 0;
    let sumLng = 0;
    let totalWeight = 0;
    let sumAccuracy = 0;

    for (const p of buffer) {
      const weight = 1 / p.accuracy;
      sumLat += p.lat * weight;
      sumLng += p.lng * weight;
      totalWeight += weight;
      sumAccuracy += p.accuracy;
    }

    return {
      latitude: sumLat / totalWeight,
      longitude: sumLng / totalWeight,
      accuracy: sumAccuracy / buffer.length
    };
  };

  const handleLocationUpdate = (position: GeolocationPosition) => {
    const currentLocation: Coordinates = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy
    };

    if (currentLocation.accuracy > MAX_ACCURACY) return;
    lastCoordsRef.current = {
      lat: currentLocation.latitude,
      lng: currentLocation.longitude
    };
    addPoint(
      currentLocation.latitude,
      currentLocation.longitude,
      currentLocation.accuracy
    );
    if (buffer.length < WINDOW_SIZE) return;

    // For More Accuracy
    const stablePoint = getWeightedMeanLocation();

    activeShifts.current.forEach((shift) => {
      processShift(shift, stablePoint);
    });
  };

  const addPoint = (lat: number, lng: number, accuracy: number) => {
    buffer.push({ lat, lng, accuracy });

    if (buffer.length > WINDOW_SIZE) {
      buffer.shift();
    }
  };

  const processShift = (shift: ShiftState, currentLocation: Coordinates) => {
    // First location
    if (!shift.startLocation) {
      shift.startLocation = currentLocation;
      return;
    }

    const distance = distanceInMeters(
      shift.startLocation.latitude,
      shift.startLocation.longitude,
      currentLocation.latitude,
      currentLocation.longitude
    );

    if (distance > geoTollerance.current) {
      notify(
        NOTIFICATION_EVENTS.GEOFENCE_ALERT,
        `You moved more than ${geoTollerance} meters from start location in Shift ${shift.shiftId}`
      );
      shift.geofenceViolated = true;
    }
  };

  const pingSafeZone = (shiftId: string, lat: number, lng: number) => {
    void visitRepository
      .checkSafeZoneLocation(shiftId, { latitude: lat, longitude: lng })
      .catch(() => undefined);
  };

  const startSafeZoneTimer = (shiftId: string) => {
    if (safeZoneTimersRef.current.has(shiftId)) return;
    const timer = window.setInterval(() => {
      const coords = lastCoordsRef.current;
      if (
        !coords ||
        !Number.isFinite(coords.lat) ||
        !Number.isFinite(coords.lng)
      ) {
        return;
      }
      pingSafeZone(shiftId, coords.lat, coords.lng);
    }, SAFE_ZONE_CHECK_MS);
    safeZoneTimersRef.current.set(shiftId, timer);
  };

  const stopSafeZoneTimer = (shiftId: string) => {
    const timer = safeZoneTimersRef.current.get(shiftId);
    if (timer) window.clearInterval(timer);
    safeZoneTimersRef.current.delete(shiftId);
  };

  const startShiftTracking = (shiftId: string) => {
    if (activeShifts.current.has(shiftId)) return;

    activeShifts.current.set(shiftId, {
      shiftId,
      startTime: Date.now(),
      startLocation: null,
      geofenceViolated: false,
      lastNotificationTime: 0
    });

    // Start GPS watch on first active shift
    startGpsWatch();
    startSafeZoneTimer(shiftId);
  };

  const stopShiftTracking = (shiftId: string) => {
    activeShifts.current.delete(shiftId);
    stopSafeZoneTimer(shiftId);

    // Stop GPS watch when no shifts are active
    if (activeShifts.current.size === 0) {
      stopGpsWatch();
    }
  };

  const value: ShiftTrackingContextType = {
    startShiftTracking,
    stopShiftTracking
  };

  return (
    <ShiftTrackingContext.Provider value={value}>
      {children}
    </ShiftTrackingContext.Provider>
  );
};
