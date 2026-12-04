import { visitRepository } from '@api/repositories';
import { SHIFT_LOG_STATE, SHIFT_STATUS } from '@constant/index';
import { isAxiosError } from 'axios';

import { saveFormOffline } from '@/db';
import {
  BlackoutClockInError,
  CareChangeClockInError,
  extractBlackoutRejection,
  extractCareChangeRejection,
  isPermanentVisitSyncRejection,
  notifyCareChangeAckRequired
} from '@/helper';
import { hasValidShiftGeo } from '@/helper/resolveShiftGpsCoords';
import type { NewShiftSchemaType } from '@/types';

import { writeSessionShiftLogs } from './activeShiftControls';
import { isClockInOfflineEligibleError } from './clockInOfflineEligibility';

import type { ClockInWizardResult } from './ClockInWizardModal';

export { isClockInOfflineEligibleError } from './clockInOfflineEligibility';

export type DirectClockInResult = {
  id: string;
  status: string;
  /** True when the shift was queued locally and still needs upload. */
  savedOffline?: boolean;
};

function extractErrorMessage(err: unknown): string {
  if (!isAxiosError(err)) {
    return err instanceof Error ? err.message : 'Unable to clock in.';
  }
  const body = err.response?.data as
    | {
        message?:
          | string
          | string[]
          | { message?: string; code?: string; reason?: string };
      }
    | undefined;
  const message = body?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && message[0]) return String(message[0]);
  if (
    message &&
    typeof message === 'object' &&
    !Array.isArray(message) &&
    typeof message.message === 'string' &&
    message.message.trim()
  ) {
    return message.message;
  }
  return 'Unable to clock in. Please try again.';
}

function buildShiftLogs(result: ClockInWizardResult, startedAt: string) {
  const lat = result.latitude;
  const lng = result.longitude;
  const hasGeo = hasValidShiftGeo(lat, lng);
  return [
    {
      status: SHIFT_LOG_STATE.START,
      timestamp: startedAt,
      latitude: hasGeo ? (lat as number) : 0,
      longitude: hasGeo ? (lng as number) : 0,
      accuracy: hasGeo ? (result.gpsAccuracy ?? 0) : 0,
      ipAddress: ''
    }
  ];
}

async function saveClockInOffline(
  result: ClockInWizardResult,
  startedAt: string,
  shiftLogs: ReturnType<typeof buildShiftLogs>,
  clientVisitId: string
): Promise<DirectClockInResult> {
  const hasGeo = hasValidShiftGeo(result.latitude, result.longitude);
  const localPayload = {
    clientId: result.clientId,
    clientVisitId,
    address: result.address.trim(),
    status: SHIFT_STATUS.RUNNING,
    startedAt,
    draft: false,
    isAdminOnly: Boolean(result.isUnityAdmin),
    orgName: 'Default Organization',
    shiftLogs: JSON.stringify(shiftLogs),
    ...(hasGeo
      ? {
          latitude: result.latitude,
          longitude: result.longitude,
          gpsAccuracy: result.gpsAccuracy
        }
      : {}),
    synced: 0,
    filePaths: [] as string[]
  } as NewShiftSchemaType;

  const offlineId = await saveFormOffline(localPayload);
  if (offlineId == null) {
    throw new Error('Unable to save clock-in offline. Please try again.');
  }

  const id = String(offlineId);
  writeSessionShiftLogs(id, shiftLogs);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('rivergrand:visit-sync-needed'));
  }

  return { id, status: SHIFT_STATUS.RUNNING, savedOffline: true };
}

/**
 * Creates a RUNNING visit from the clock-in wizard result and skips the
 * legacy create-shift form modal. Falls back to offline queue only when there
 * is no HTTP response (true offline / timeout). Sends a stable clientVisitId
 * so a timeout-after-commit retry does not create a duplicate visit.
 */
export async function startShiftFromClockInWizard(
  result: ClockInWizardResult
): Promise<DirectClockInResult> {
  const startedAt = new Date().toISOString();
  const shiftLogs = buildShiftLogs(result, startedAt);
  // Mint once before the online attempt so a timeout-after-commit sync
  // dedupes against the visit the server may already have created.
  const clientVisitId = crypto.randomUUID();

  if (!navigator.onLine) {
    return saveClockInOffline(result, startedAt, shiftLogs, clientVisitId);
  }

  const formData = new FormData();
  formData.append('clientId', result.clientId);
  formData.append('clientVisitId', clientVisitId);
  formData.append('address', result.address.trim());
  formData.append('status', SHIFT_STATUS.RUNNING);
  formData.append('startedAt', startedAt);
  formData.append('draft', 'false');
  formData.append('orgName', 'Default Organization');
  formData.append('shiftLogs', JSON.stringify(shiftLogs));
  formData.append('filePaths', '');
  if (result.isUnityAdmin) {
    formData.append('isAdminOnly', 'true');
  }

  if (hasValidShiftGeo(result.latitude, result.longitude)) {
    formData.append('latitude', String(result.latitude));
    formData.append('longitude', String(result.longitude));
    if (typeof result.gpsAccuracy === 'number') {
      formData.append('gpsAccuracy', String(result.gpsAccuracy));
    }
  }

  try {
    const response = await visitRepository.create(formData);
    const payload = (response?.data ?? {}) as {
      data?: Record<string, unknown>;
      success?: boolean;
      message?: string;
    };
    const data =
      (payload.data as Record<string, unknown> | undefined) ??
      (payload as unknown as Record<string, unknown>);

    if (payload.success === false) {
      throw new Error(payload.message || 'Unable to clock in.');
    }

    const id = data?.id != null ? String(data.id) : '';
    const status =
      data?.status != null ? String(data.status) : SHIFT_STATUS.RUNNING;

    if (!id) {
      throw new Error('Clock in succeeded but no shift id was returned.');
    }

    const hasGeo = hasValidShiftGeo(result.latitude, result.longitude);
    const localPayload = {
      id,
      clientId: result.clientId,
      clientVisitId,
      address: result.address.trim(),
      status,
      startedAt,
      draft: false,
      isAdminOnly: Boolean(result.isUnityAdmin),
      orgName: 'Default Organization',
      shiftLogs: JSON.stringify(shiftLogs),
      ...(hasGeo
        ? {
            latitude: result.latitude,
            longitude: result.longitude,
            gpsAccuracy: result.gpsAccuracy
          }
        : {}),
      synced: 1,
      filePaths: [] as string[]
    } as NewShiftSchemaType;

    await saveFormOffline(localPayload);
    writeSessionShiftLogs(id, shiftLogs);

    return { id, status };
  } catch (err) {
    const blackout = extractBlackoutRejection(err);
    if (blackout) {
      // Never create a local RUNNING visit when the server blocked clock-in for
      // blackout — that produces bogus visitId=1 and skips the exception modal.
      throw new BlackoutClockInError({
        blackoutId: blackout.blackoutId,
        reason: blackout.reason,
        clientId: result.clientId,
        message: blackout.message
      });
    }
    const careChange = extractCareChangeRejection(err);
    if (careChange) {
      notifyCareChangeAckRequired();
      throw new CareChangeClockInError(careChange);
    }
    if (isPermanentVisitSyncRejection(err)) {
      throw new Error(extractErrorMessage(err));
    }
    // MED-BUG-15: only queue RUNNING offline when there was no HTTP response.
    // A 403 / unknown 400 / 5xx body means the server spoke — do not invent a
    // local running shift (timeout-after-commit uses clientVisitId on retry).
    if (!isClockInOfflineEligibleError(err)) {
      throw new Error(extractErrorMessage(err));
    }
    try {
      return await saveClockInOffline(
        result,
        startedAt,
        shiftLogs,
        clientVisitId
      );
    } catch {
      throw new Error(extractErrorMessage(err));
    }
  }
}
