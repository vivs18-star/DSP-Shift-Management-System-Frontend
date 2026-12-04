import { describe, expect, it } from 'vitest';

import {
  getShiftStatusLoadingBudgetMs,
  isShiftStatusGateLoading,
  SHIFT_STATUS_LOADING_MAX_MS,
  SHIFT_STATUS_RUNNING_MAX_MS,
  type ShiftStatusGateInput
} from './shiftStatusGate';

/** First sync still running on a fresh device, online, nothing local yet. */
const syncing = (
  overrides: Partial<ShiftStatusGateInput> = {}
): ShiftStatusGateInput => ({
  initialSyncSettled: false,
  isLocalVisitsLoading: false,
  isSyncing: true,
  isOnline: true,
  reconciled: false,
  synced: false,
  hasLocalActiveShift: false,
  serverActiveShift: 'unknown',
  ...overrides
});

describe('isShiftStatusGateLoading (#1045)', () => {
  it('waits on the first sync while the server has not answered', () => {
    expect(isShiftStatusGateLoading(syncing())).toBe(true);
  });

  it('offers Clock In once the server confirms no running shift, even mid-sync', () => {
    expect(
      isShiftStatusGateLoading(syncing({ serverActiveShift: 'none' }))
    ).toBe(false);
  });

  it('keeps waiting for the sync when the server reports a running shift the device lacks', () => {
    expect(
      isShiftStatusGateLoading(syncing({ serverActiveShift: 'running' }))
    ).toBe(true);
  });

  it('keeps waiting while the local store is still being read', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ isLocalVisitsLoading: true, serverActiveShift: 'none' })
      )
    ).toBe(true);
  });

  it('never loads once the first sync has settled', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ initialSyncSettled: true, isLocalVisitsLoading: true })
      )
    ).toBe(false);
  });

  it('does not wait when offline and nothing is syncing', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ isOnline: false, isSyncing: false })
      )
    ).toBe(false);
  });

  it('stops loading once the screen-level cap has elapsed', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ isLocalVisitsLoading: true, loadingTimedOut: true })
      )
    ).toBe(false);
    expect(
      isShiftStatusGateLoading(
        syncing({ serverActiveShift: 'running', loadingTimedOut: true })
      )
    ).toBe(false);
  });

  it('keeps the previous behaviour for a local running shift during sync', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ hasLocalActiveShift: true, serverActiveShift: 'none' })
      )
    ).toBe(true);
    expect(
      isShiftStatusGateLoading(
        syncing({
          hasLocalActiveShift: true,
          isSyncing: false,
          reconciled: true,
          synced: false
        })
      )
    ).toBe(false);
  });
});

describe('Loading shift fallbacks (#1074)', () => {
  it('offers Clock In from local data when the server check failed mid-sync', () => {
    expect(
      isShiftStatusGateLoading(syncing({ serverActiveShift: 'failed' }))
    ).toBe(false);
  });

  it('still waits for the local store even when the server check failed', () => {
    expect(
      isShiftStatusGateLoading(
        syncing({ serverActiveShift: 'failed', isLocalVisitsLoading: true })
      )
    ).toBe(true);
  });

  it('caps the spinner well below the sync failsafe unless a shift is running', () => {
    expect(getShiftStatusLoadingBudgetMs('unknown')).toBe(
      SHIFT_STATUS_LOADING_MAX_MS
    );
    expect(getShiftStatusLoadingBudgetMs('none')).toBe(
      SHIFT_STATUS_LOADING_MAX_MS
    );
    expect(SHIFT_STATUS_LOADING_MAX_MS).toBeLessThanOrEqual(5_000);
    expect(getShiftStatusLoadingBudgetMs('running')).toBe(
      SHIFT_STATUS_RUNNING_MAX_MS
    );
  });
});
