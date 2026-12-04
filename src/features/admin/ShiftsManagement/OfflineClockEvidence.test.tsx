// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const useOfflineClockEvents = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

vi.mock('@helper/dateUtils', () => ({
  formatDateTime12Hour: (value: string) => `formatted:${value}`
}));

vi.mock('@api/offlineClock', () => ({
  useOfflineClockEvents: (...args: unknown[]) => useOfflineClockEvents(...args)
}));

import {
  buildOfflineMapLink,
  collectPendingOfflineVisitIds,
  isOfflinePendingReview,
  resolveOfflineEventCoords
} from './offlineClockDisplay';
import OfflineClockEvidence from './OfflineClockEvidence';

import type { OfflineClockEventDTO } from '@api/types/offlineClock.dto';

const makeEvent = (
  overrides: Partial<OfflineClockEventDTO> = {}
): OfflineClockEventDTO => ({
  id: 'evt-1',
  orgId: 'org-1',
  dspId: 'dsp-1',
  clientId: 'client-1',
  visitId: 'visit-1',
  clientEventId: 'client-evt-1',
  action: 'CLOCK_IN',
  deviceCapturedAt: '2026-11-10T14:00:00.000Z',
  deviceTimezone: 'America/Los_Angeles',
  locationAvailable: true,
  latitude: '45.52306100',
  longitude: '-122.67648200',
  locationAccuracyMeters: '12.4',
  locationCapturedAt: '2026-11-10T13:59:50.000Z',
  locationSource: 'GPS',
  locationUnavailableReason: null,
  status: 'OFFLINE_PENDING_REVIEW',
  isOfficial: false,
  reviewFlags: [],
  reviewedBy: null,
  reviewedAt: null,
  reviewNote: null,
  createdAt: '2026-11-10T16:00:00.000Z',
  updatedAt: '2026-11-10T16:00:00.000Z',
  ...overrides
});

describe('offlineClockDisplay helpers', () => {
  it('detects OFFLINE_PENDING_REVIEW only', () => {
    expect(isOfflinePendingReview(makeEvent())).toBe(true);
    expect(isOfflinePendingReview(makeEvent({ status: 'VALIDATED' }))).toBe(
      false
    );
    expect(isOfflinePendingReview(null)).toBe(false);
  });

  it('collects visit ids of pending events, skipping shiftless and reviewed ones', () => {
    const ids = collectPendingOfflineVisitIds([
      makeEvent({ id: 'a', visitId: 'v1' }),
      makeEvent({ id: 'b', visitId: null }),
      makeEvent({ id: 'c', visitId: 'v2', status: 'REJECTED' }),
      makeEvent({ id: 'd', visitId: 'v3' })
    ]);
    expect([...ids].sort()).toEqual(['v1', 'v3']);
    expect(collectPendingOfflineVisitIds(undefined).size).toBe(0);
  });

  it('parses string decimals and rejects missing or out-of-range coordinates', () => {
    expect(resolveOfflineEventCoords(makeEvent())).toEqual({
      lat: 45.523061,
      lng: -122.676482
    });
    expect(
      resolveOfflineEventCoords(makeEvent({ latitude: null, longitude: null }))
    ).toBeNull();
    expect(
      resolveOfflineEventCoords(makeEvent({ latitude: 120, longitude: 10 }))
    ).toBeNull();
    expect(buildOfflineMapLink(1.5, -2)).toBe(
      'https://www.google.com/maps?q=1.5,-2'
    );
  });
});

describe('OfflineClockEvidence', () => {
  beforeEach(() => {
    useOfflineClockEvents.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders nothing when the shift has no offline clock actions', () => {
    useOfflineClockEvents.mockReturnValue({ data: [] });
    const { container } = render(<OfflineClockEvidence visitId="visit-1" />);
    expect(container.innerHTML).toBe('');
    expect(useOfflineClockEvents).toHaveBeenCalledWith(
      { visitId: 'visit-1' },
      true
    );
  });

  it('renders gracefully when the events request fails', () => {
    useOfflineClockEvents.mockReturnValue({ data: undefined, isError: true });
    const { container } = render(<OfflineClockEvidence visitId="visit-1" />);
    expect(container.innerHTML).toBe('');
  });

  it('shows the pending-review badge with device time and location evidence', () => {
    useOfflineClockEvents.mockReturnValue({
      data: [
        makeEvent({
          id: 'out',
          action: 'CLOCK_OUT',
          deviceCapturedAt: '2026-11-10T18:00:00.000Z',
          latitude: null,
          longitude: null,
          locationAccuracyMeters: null,
          locationCapturedAt: null,
          locationSource: null,
          locationAvailable: false,
          locationUnavailableReason: 'PERMISSION_DENIED',
          reviewFlags: ['LOCATION_UNAVAILABLE']
        }),
        makeEvent()
      ]
    });

    render(<OfflineClockEvidence visitId="visit-1" />);

    expect(screen.getByTestId('offline-clock-evidence')).toBeTruthy();
    expect(
      screen.getAllByTestId('offline-pending-review-badge').length
    ).toBeGreaterThan(0);
    expect(screen.getByText('offlineClock.unofficialNotice')).toBeTruthy();

    const cards = screen.getAllByTestId('offline-clock-event');
    expect(cards).toHaveLength(2);
    // Sorted by device time: clock-in first.
    expect(cards[0].textContent).toContain('offlineClock.actions.clockIn');
    expect(cards[1].textContent).toContain('offlineClock.actions.clockOut');

    expect(cards[0].textContent).toContain(
      'formatted:2026-11-10T14:00:00.000Z'
    );
    expect(cards[0].textContent).toContain('America/Los_Angeles');
    expect(cards[0].textContent).toContain('45.523061, -122.676482');
    const link = screen.getByRole('link', { name: 'offlineClock.viewOnMap' });
    expect(link.getAttribute('href')).toBe(
      'https://www.google.com/maps?q=45.523061,-122.676482'
    );

    expect(cards[1].textContent).toContain('offlineClock.locationUnavailable');
    expect(cards[1].textContent).toContain('PERMISSION_DENIED');
    expect(cards[1].textContent).toContain(
      'offlineClock.flags.LOCATION_UNAVAILABLE'
    );
  });

  it('omits the pending badge once the entries are reviewed', () => {
    useOfflineClockEvents.mockReturnValue({
      data: [makeEvent({ status: 'VALIDATED', isOfficial: true })]
    });
    render(<OfflineClockEvidence visitId="visit-1" />);
    expect(screen.getByTestId('offline-clock-evidence')).toBeTruthy();
    expect(screen.queryByTestId('offline-pending-review-badge')).toBeNull();
    expect(screen.getByText('offlineClock.status.validated')).toBeTruthy();
  });
});
