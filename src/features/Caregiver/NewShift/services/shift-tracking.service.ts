import { visitRepository } from '@api/repositories/visit';
import { NOTIFICATION_EVENTS } from '@constant/index';
import {
  geofenceDistanceToMeters,
  type EffectiveClockOutReminderSettings
} from '@helper/clockOutReminder.util';
import { distanceInMeters } from '@helper/distance.service';
import { showToast } from '@helper/index';
import { notify } from '@helper/notify';

import { getSystemSetting } from '@/db';
import i18n from '@/i18n';

let lastNotifyTime = 0;
let lastGeofenceAlert = 0;
let lastClockOutReminderCheck = 0;
let clockOutReminderSentForVisitId: string | null = null;

type ShiftNotificationContext = {
  visitId?: string;
  clientName?: string;
  startedAt?: string;
  clockOutReminderAlreadySent?: boolean;
};

let shiftNotificationContext: ShiftNotificationContext = {};

/** Org geofence tolerance (meters) for visit-submission alerts — separate from clock-out reminder. */
const CLOCK_OUT_REMINDER_CHECK_MS = 60 * 1000;

export function setShiftNotificationContext(context: ShiftNotificationContext) {
  if (context.visitId && context.visitId !== shiftNotificationContext.visitId) {
    // New visit — restart the hourly reminder cadence for this shift.
    lastNotifyTime = 0;
  }
  shiftNotificationContext = context;
  if (
    context.clockOutReminderAlreadySent &&
    context.visitId &&
    clockOutReminderSentForVisitId !== context.visitId
  ) {
    clockOutReminderSentForVisitId = context.visitId;
  }
}

export function clearShiftNotificationContext() {
  shiftNotificationContext = {};
  lastNotifyTime = 0;
  lastClockOutReminderCheck = 0;
  clockOutReminderSentForVisitId = null;
}

/** At most one SHIFT_RUNNING_REMINDER per hour (was 30s → ~960/shift). */
export const NOTIFICATION_FREQUENCY_MS = 60 * 60 * 1000; // 1 HOUR
const GEOLOCATION_ALERT_FREQUENCY = 1 * 60 * 1000; // 1 MIN

const WINDOW_SIZE = 7;
const MAX_ACCURACY = 50;
const buffer: { lat: number; lng: number; accuracy: number }[] = [];

async function getVisitGeofenceToleranceMeters(): Promise<number> {
  const value = Number(
    (await getSystemSetting('geofenceTolerance')) ?? 328.084
  );
  const unit =
    ((await getSystemSetting('geofenceToleranceUnit')) as
      | 'MILES'
      | 'FEET'
      | null) ?? 'FEET';

  return geofenceDistanceToMeters(value, unit);
}

async function getEffectiveClockOutReminderSettings(): Promise<EffectiveClockOutReminderSettings | null> {
  const effective = (await getSystemSetting(
    'effectiveClockOutReminder'
  )) as EffectiveClockOutReminderSettings | null;

  if (effective?.distanceValue && effective?.distanceUnit && effective?.hours) {
    return effective;
  }

  const distanceValue = Number(
    (await getSystemSetting('clockOutReminderDistanceValue')) ?? 0.5
  );
  const distanceUnit =
    ((await getSystemSetting('clockOutReminderDistanceUnit')) as
      | 'MILES'
      | 'FEET'
      | null) ?? 'MILES';
  const hours = Number((await getSystemSetting('clockOutReminderHours')) ?? 8);

  if (!distanceValue || !hours) return null;

  return { distanceValue, distanceUnit, hours };
}

function isClockOutReminderBlocked(visitId: string | undefined): boolean {
  if (!visitId) return true;
  return (
    clockOutReminderSentForVisitId === visitId ||
    Boolean(shiftNotificationContext.clockOutReminderAlreadySent)
  );
}

async function fireClockOutReminder(reason: 'geofence' | 'hours') {
  const visitId = shiftNotificationContext.visitId;
  if (isClockOutReminderBlocked(visitId)) return;

  clockOutReminderSentForVisitId = visitId!;

  showToast(
    i18n.t('newShift.messages.clockOutReminderTitle', { ns: 'dsp' }),
    'ERROR'
  );
  notify(
    NOTIFICATION_EVENTS.CLOCK_OUT_REMINDER,
    i18n.t(
      reason === 'geofence'
        ? 'newShift.messages.clockOutReminderBodyGeofence'
        : 'newShift.messages.clockOutReminderBodyHours',
      { ns: 'dsp' }
    )
  );

  try {
    await visitRepository.markClockOutReminderSent(visitId!, reason);
    shiftNotificationContext.clockOutReminderAlreadySent = true;
  } catch {
    // In-memory guard still prevents duplicates this session.
  }
}

async function evaluateClockOutReminder(
  distanceFromStart: number | null,
  now: number
): Promise<void> {
  if (!shiftNotificationContext.startedAt) return;
  if (isClockOutReminderBlocked(shiftNotificationContext.visitId)) return;

  const settings = await getEffectiveClockOutReminderSettings();
  if (!settings) return;

  const elapsedHours =
    (now - new Date(shiftNotificationContext.startedAt).getTime()) /
    (1000 * 60 * 60);
  const exceededHours = elapsedHours >= settings.hours;

  let leftGeofence = false;
  if (distanceFromStart !== null) {
    const thresholdMeters = geofenceDistanceToMeters(
      settings.distanceValue,
      settings.distanceUnit
    );
    leftGeofence = distanceFromStart > thresholdMeters;
  }

  if (leftGeofence || exceededHours) {
    await fireClockOutReminder(leftGeofence ? 'geofence' : 'hours');
  }
}

/** Hours-only check — separate from SHIFT_RUNNING_REMINDER. */
export async function checkClockOutReminder() {
  const now = Date.now();
  if (now - lastClockOutReminderCheck < CLOCK_OUT_REMINDER_CHECK_MS) return;
  lastClockOutReminderCheck = now;
  await evaluateClockOutReminder(null, now);
}

export async function handleLocationUpdate(
  startLat: number,
  startLng: number,
  pos: GeolocationPosition
) {
  const { latitude, longitude, accuracy } = pos.coords;
  const now = Date.now();

  if (accuracy > MAX_ACCURACY) return;
  addPoint(latitude, longitude, pos.coords.accuracy);
  if (buffer.length < WINDOW_SIZE) return;

  const stablePoint = getWeightedMeanLocation();

  const distance = distanceInMeters(
    startLat,
    startLng,
    stablePoint.lat,
    stablePoint.lng
  );

  const geoTolerance = await getVisitGeofenceToleranceMeters();

  if (
    distance > geoTolerance &&
    now - lastGeofenceAlert > GEOLOCATION_ALERT_FREQUENCY
  ) {
    showToast(
      i18n.t('newShift.messages.geofenceAlertTitle', { ns: 'dsp' }),
      'ERROR'
    );
    notify(
      NOTIFICATION_EVENTS.GEOFENCE_ALERT,
      i18n.t('newShift.messages.geofenceAlertBody', {
        ns: 'dsp',
        meters: Math.round(geoTolerance)
      })
    );
    lastGeofenceAlert = now;
    return distance;
  }

  await evaluateClockOutReminder(distance, now);

  checkTimeBasedNotification();
  return distance;
}

export function checkTimeBasedNotification() {
  const now = Date.now();
  if (lastNotifyTime === 0) lastNotifyTime = now;
  if (now - lastNotifyTime > NOTIFICATION_FREQUENCY_MS) {
    const visitId = shiftNotificationContext.visitId;
    if (shiftNotificationContext.startedAt) {
      const elapsedMinutes = Math.floor(
        (now - new Date(shiftNotificationContext.startedAt).getTime()) /
          (60 * 1000)
      );

      notify(NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER, '', {
        clientName: shiftNotificationContext.clientName,
        elapsedMinutes,
        visitId
      });
    } else {
      notify(
        NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER,
        i18n.t('newShift.messages.shiftInProgress', { ns: 'dsp' }),
        { visitId }
      );
    }
    lastNotifyTime = now;
  }
}

function getWeightedMeanLocation() {
  let sumLat = 0;
  let sumLng = 0;
  let totalWeight = 0;

  for (const p of buffer) {
    const weight = 1 / p.accuracy;
    sumLat += p.lat * weight;
    sumLng += p.lng * weight;
    totalWeight += weight;
  }

  return {
    lat: sumLat / totalWeight,
    lng: sumLng / totalWeight
  };
}

function addPoint(lat: number, lng: number, accuracy: number) {
  buffer.push({ lat, lng, accuracy });

  if (buffer.length > WINDOW_SIZE) {
    buffer.shift();
  }
}
