import { type ReactNode } from 'react';

import { useOfflineClockEvents } from '@api/offlineClock';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { useTranslation } from 'react-i18next';

import OfflineClockBadge from './OfflineClockBadge';
import {
  buildOfflineMapLink,
  isOfflinePendingReview,
  parseOfflineNumber,
  resolveOfflineEventCoords,
  sortOfflineEventsByDeviceTime
} from './offlineClockDisplay';

import type { OfflineClockEventDTO } from '@api/types/offlineClock.dto';

const formatWhen = (value: string | null | undefined): string =>
  (value && formatDateTime12Hour(value)) || '—';

const EvidenceRow = ({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-0.5 min-w-0">
    <dt className="text-11px sm:text-xs text-muted-foreground">{label}</dt>
    <dd className="text-13px sm:text-sm font-medium text-foreground break-words">
      {children}
    </dd>
  </div>
);

export const OfflineClockEventCard = ({
  event
}: {
  event: OfflineClockEventDTO;
}) => {
  const { t } = useTranslation('shiftsManagement');
  const coords = resolveOfflineEventCoords(event);
  const accuracy = parseOfflineNumber(event.locationAccuracyMeters);
  const flags = Array.isArray(event.reviewFlags) ? event.reviewFlags : [];
  const pending = isOfflinePendingReview(event);
  const actionLabel =
    event.action === 'CLOCK_IN'
      ? t('offlineClock.actions.clockIn')
      : event.action === 'CLOCK_OUT'
        ? t('offlineClock.actions.clockOut')
        : String(event.action ?? '—');

  return (
    <div
      data-testid="offline-clock-event"
      className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-900/10 p-3 sm:p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">
          {actionLabel}
        </span>
        {pending ? (
          <OfflineClockBadge />
        ) : (
          <span className="inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
            {event.status === 'VALIDATED'
              ? t('offlineClock.status.validated')
              : event.status === 'REJECTED'
                ? t('offlineClock.status.rejected')
                : String(event.status ?? '—')}
          </span>
        )}
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <EvidenceRow label={t('offlineClock.deviceTime')}>
          {formatWhen(event.deviceCapturedAt)}
          {event.deviceTimezone ? (
            <span className="text-muted-foreground font-normal">
              {' '}
              ({event.deviceTimezone})
            </span>
          ) : null}
        </EvidenceRow>
        <EvidenceRow label={t('offlineClock.syncedAt')}>
          {formatWhen(event.createdAt)}
        </EvidenceRow>
        <EvidenceRow label={t('offlineClock.location')}>
          {coords ? (
            <span className="flex flex-col gap-0.5">
              <span>
                {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
              </span>
              {accuracy !== null ? (
                <span className="text-muted-foreground font-normal">
                  {t('offlineClock.accuracy', {
                    value: Math.round(accuracy)
                  })}
                </span>
              ) : null}
              {event.locationSource ? (
                <span className="text-muted-foreground font-normal">
                  {t('offlineClock.source', { value: event.locationSource })}
                </span>
              ) : null}
              <a
                href={buildOfflineMapLink(coords.lat, coords.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline font-normal"
              >
                {t('offlineClock.viewOnMap')}
              </a>
            </span>
          ) : (
            <span className="text-muted-foreground font-normal">
              {t('offlineClock.locationUnavailable')}
              {event.locationUnavailableReason
                ? ` (${event.locationUnavailableReason})`
                : ''}
            </span>
          )}
        </EvidenceRow>
        <EvidenceRow label={t('offlineClock.locationCapturedAt')}>
          {formatWhen(event.locationCapturedAt)}
        </EvidenceRow>
      </dl>
      {flags.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-11px sm:text-xs text-muted-foreground">
            {t('offlineClock.reviewFlags')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {flags.map((flag) => (
              <span
                key={flag}
                className="text-11px font-medium px-2 py-0.5 rounded bg-card border border-border text-foreground"
              >
                {t(`offlineClock.flags.${flag}`, { defaultValue: flag })}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {event.reviewNote ? (
        <p className="text-xs text-muted-foreground">
          {t('offlineClock.reviewNote', { note: event.reviewNote })}
        </p>
      ) : null}
    </div>
  );
};

/**
 * Device-captured evidence for offline clock-in / clock-out on one shift.
 * Renders nothing when the shift has no offline clock actions (or the list
 * cannot be loaded), so it never blocks the shift detail view.
 */
const OfflineClockEvidence = ({ visitId }: { visitId: string }) => {
  const { t } = useTranslation('shiftsManagement');
  const { data } = useOfflineClockEvents({ visitId }, Boolean(visitId));
  const events = Array.isArray(data)
    ? sortOfflineEventsByDeviceTime(
        data.filter((event) => event && event.visitId === visitId)
      )
    : [];

  if (events.length === 0) return null;

  const anyPending = events.some(isOfflinePendingReview);

  return (
    <section
      data-testid="offline-clock-evidence"
      className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('offlineClock.sectionTitle')}
        </h5>
        {anyPending ? <OfflineClockBadge /> : null}
      </div>
      {anyPending ? (
        <p className="text-xs text-muted-foreground">
          {t('offlineClock.unofficialNotice')}
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        {events.map((event) => (
          <OfflineClockEventCard key={event.id} event={event} />
        ))}
      </div>
    </section>
  );
};

export default OfflineClockEvidence;
