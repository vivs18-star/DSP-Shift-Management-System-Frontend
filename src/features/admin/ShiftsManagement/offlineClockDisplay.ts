import {
  OFFLINE_CLOCK_EVENT_STATUS,
  type OfflineClockEventDTO
} from '@api/types/offlineClock.dto';

/** True while an offline clock action is still unofficial and awaiting review. */
export const isOfflinePendingReview = (
  event: Pick<OfflineClockEventDTO, 'status'> | null | undefined
): boolean => event?.status === OFFLINE_CLOCK_EVENT_STATUS.PENDING_REVIEW;

/** Visit ids that have at least one offline clock action pending review. */
export const collectPendingOfflineVisitIds = (
  events: OfflineClockEventDTO[] | null | undefined
): Set<string> => {
  const ids = new Set<string>();
  for (const event of events ?? []) {
    if (event?.visitId && isOfflinePendingReview(event)) ids.add(event.visitId);
  }
  return ids;
};

/** Decimal columns can be serialized as strings; anything unusable becomes null. */
export const parseOfflineNumber = (
  value: number | string | null | undefined
): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const resolveOfflineEventCoords = (
  event: Pick<OfflineClockEventDTO, 'latitude' | 'longitude'>
): { lat: number; lng: number } | null => {
  const lat = parseOfflineNumber(event.latitude);
  const lng = parseOfflineNumber(event.longitude);
  if (lat === null || lng === null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
};

export const buildOfflineMapLink = (lat: number, lng: number): string =>
  `https://www.google.com/maps?q=${lat},${lng}`;

/** Oldest device capture first, so clock-in reads before clock-out. */
export const sortOfflineEventsByDeviceTime = (
  events: OfflineClockEventDTO[]
): OfflineClockEventDTO[] =>
  [...events].sort((a, b) => {
    const aMs = new Date(a.deviceCapturedAt).getTime();
    const bMs = new Date(b.deviceCapturedAt).getTime();
    return (Number.isNaN(aMs) ? 0 : aMs) - (Number.isNaN(bMs) ? 0 : bMs);
  });
