import { SHIFT_STATUS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import {
  resolveActiveVisit,
  shouldShowActiveShiftLoading
} from './currentShiftUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

const baseVisit = (overrides: Partial<MyShiftVisit> = {}): MyShiftVisit => ({
  clientId: 'client-1',
  startedAt: '',
  endedAt: '',
  orgName: 'Org',
  serviceType: 'Wellness Check',
  synced: 1,
  draft: false,
  createdAt: '2026-06-22T08:00:00.000Z',
  updatedAt: '2026-06-22T08:00:00.000Z',
  ...overrides
});

const VISIT_A = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const VISIT_B = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
const VISIT_DONE = 'cccccccc-dddd-4eee-8fff-000000000000';

describe('resolveActiveVisit', () => {
  it('prefers the visit matching the requested visitId query param', () => {
    const visits = [
      baseVisit({
        id: VISIT_A,
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-27T10:00:00.000Z'
      }),
      baseVisit({
        id: VISIT_B,
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-27T11:00:00.000Z'
      })
    ];

    expect(resolveActiveVisit(visits, VISIT_A)?.id).toBe(VISIT_A);
  });

  it('falls back to the newest RUNNING visit when no visitId param is given', () => {
    const visits = [
      baseVisit({
        id: VISIT_A,
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-27T09:00:00.000Z'
      }),
      baseVisit({
        id: VISIT_B,
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-27T12:00:00.000Z'
      })
    ];

    expect(resolveActiveVisit(visits, null)?.id).toBe(VISIT_B);
  });

  it('falls back to a RUNNING visit when the requested visitId is not found locally yet', () => {
    const visits = [
      baseVisit({
        id: VISIT_B,
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-27T12:00:00.000Z'
      })
    ];

    expect(resolveActiveVisit(visits, 'not-synced-yet')?.id).toBe(VISIT_B);
  });

  it('shows the remaining open client after the selected client clocks out', () => {
    const visits = [
      baseVisit({
        id: VISIT_A,
        clientId: 'A',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-10-22T09:00:00Z'
      }),
      baseVisit({
        id: VISIT_B,
        clientId: 'B',
        status: SHIFT_STATUS.COMPLETED,
        startedAt: '2026-10-22T10:00:00Z',
        endedAt: '2026-10-22T14:00:00Z'
      })
    ];
    expect(resolveActiveVisit(visits, VISIT_B)?.id).toBe(VISIT_A);
    expect(resolveActiveVisit(visits, VISIT_A)?.endedAt).toBe('');
  });

  it('returns undefined when there is no active shift', () => {
    const visits = [
      baseVisit({
        id: VISIT_DONE,
        status: SHIFT_STATUS.COMPLETED,
        endedAt: '2026-07-27T09:00:00.000Z'
      })
    ];

    expect(resolveActiveVisit(visits, null)).toBeUndefined();
  });
});

describe('shouldShowActiveShiftLoading', () => {
  const idle = {
    isLoading: false,
    isSyncing: false,
    isOnline: true,
    synced: true,
    isRunning: false,
    visitCount: 13
  };

  it('does not unmount an idle shift list during background sync', () => {
    expect(
      shouldShowActiveShiftLoading({
        ...idle,
        isSyncing: true,
        synced: false
      })
    ).toBe(false);
  });

  it('waits when there is no visit snapshot yet', () => {
    expect(
      shouldShowActiveShiftLoading({
        ...idle,
        isLoading: true,
        visitCount: 0
      })
    ).toBe(true);
  });

  it('stops waiting once the first sync settled, even when it failed', () => {
    expect(
      shouldShowActiveShiftLoading({
        ...idle,
        synced: false,
        isSyncing: true,
        visitCount: 0,
        initialSyncSettled: true
      })
    ).toBe(false);
  });

  it('does not block a running shift behind the loading gate', () => {
    expect(
      shouldShowActiveShiftLoading({
        ...idle,
        isSyncing: true,
        synced: false,
        isRunning: true,
        visitCount: 1
      })
    ).toBe(false);
  });
});
