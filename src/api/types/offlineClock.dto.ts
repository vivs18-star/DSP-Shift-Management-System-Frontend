/**
 * Offline clock-in / clock-out captured on a DSP device without a connection
 * (RG-MOB-09). Mirrors `OfflineClockEvent` in UnityDspAPI
 * (`src/modules/offline-clock`), returned by `GET /offline-clock/events`.
 *
 * These entries are never official time on their own: they stay
 * `OFFLINE_PENDING_REVIEW` (and `isOfficial: false`) until the compliance
 * workflow validates or rejects them.
 */
export const OFFLINE_CLOCK_EVENT_STATUS = {
  PENDING_REVIEW: 'OFFLINE_PENDING_REVIEW',
  VALIDATED: 'VALIDATED',
  REJECTED: 'REJECTED'
} as const;

export type OfflineClockEventStatus =
  (typeof OFFLINE_CLOCK_EVENT_STATUS)[keyof typeof OFFLINE_CLOCK_EVENT_STATUS];

export type OfflineClockAction = 'CLOCK_IN' | 'CLOCK_OUT';

export type OfflineLocationSource = 'GPS' | 'NETWORK' | 'LAST_KNOWN';

export type OfflineClockReviewFlag =
  | 'LOCATION_UNAVAILABLE'
  | 'DEVICE_TIME_IN_FUTURE'
  | 'NO_LINKED_SHIFT'
  | 'SHIFT_CANCELLED'
  | 'SHIFT_ALREADY_CLOCKED_IN'
  | 'SHIFT_ALREADY_CLOCKED_OUT'
  | 'DUPLICATE_ACTION'
  | 'CLOCK_OUT_WITHOUT_CLOCK_IN'
  | 'CLOCK_OUT_BEFORE_CLOCK_IN';

export interface OfflineClockEventDTO {
  id: string;
  orgId: string;
  dspId: string;
  clientId: string;
  visitId: string | null;
  clientEventId: string;
  action: OfflineClockAction;
  /** Device time when the DSP tapped clock in / clock out (ISO 8601). */
  deviceCapturedAt: string;
  deviceTimezone: string | null;
  locationAvailable: boolean;
  /** Postgres decimals may arrive serialized as strings. */
  latitude: number | string | null;
  longitude: number | string | null;
  locationAccuracyMeters: number | string | null;
  locationCapturedAt: string | null;
  locationSource: OfflineLocationSource | null;
  locationUnavailableReason: string | null;
  status: OfflineClockEventStatus | string;
  isOfficial: boolean;
  /** `OfflineClockReviewFlag` values; typed loosely so new server flags still render. */
  reviewFlags: string[] | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  /** Server receipt (sync) time, distinct from the device capture time. */
  createdAt: string;
  updatedAt: string;
}

export interface OfflineClockEventListParams {
  status?: OfflineClockEventStatus;
  dspId?: string;
  visitId?: string;
}
