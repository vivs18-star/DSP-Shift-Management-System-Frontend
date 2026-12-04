// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  getInitialSyncFailsafeRemainingMs,
  isInitialSyncSettledForSession,
  markInitialSyncSettledForSession,
  resetInitialSyncGateForTests
} from './initialSyncGate';

const FAILSAFE_MS = 15_000;

afterEach(() => {
  resetInitialSyncGateForTests();
});

describe('initial sync gate (#988)', () => {
  it('starts unsettled with the full failsafe window', () => {
    expect(isInitialSyncSettledForSession('dsp-1', 1_000)).toBe(false);
    expect(
      getInitialSyncFailsafeRemainingMs('dsp-1', FAILSAFE_MS, 1_000)
    ).toBe(FAILSAFE_MS);
  });

  it('stays settled when the sync provider mounts again in the same session', () => {
    isInitialSyncSettledForSession('dsp-1', 1_000);
    markInitialSyncSettledForSession('dsp-1', 5_000);
    // A remount (e.g. back from the 404 page to /dsp/main) must not show
    // "Loading shift" again.
    expect(isInitialSyncSettledForSession('dsp-1', 60_000)).toBe(true);
    expect(
      getInitialSyncFailsafeRemainingMs('dsp-1', FAILSAFE_MS, 60_000)
    ).toBe(0);
  });

  it('keeps the original failsafe deadline across remounts', () => {
    getInitialSyncFailsafeRemainingMs('dsp-1', FAILSAFE_MS, 1_000);
    // Remount 10s later: only the 5s left of the first window remain.
    expect(
      getInitialSyncFailsafeRemainingMs('dsp-1', FAILSAFE_MS, 11_000)
    ).toBe(5_000);
    expect(
      getInitialSyncFailsafeRemainingMs('dsp-1', FAILSAFE_MS, 30_000)
    ).toBe(0);
  });

  it('makes a different user wait for their own first sync', () => {
    markInitialSyncSettledForSession('dsp-1', 1_000);
    expect(isInitialSyncSettledForSession('dsp-2', 2_000)).toBe(false);
    expect(
      getInitialSyncFailsafeRemainingMs('dsp-2', FAILSAFE_MS, 2_000)
    ).toBe(FAILSAFE_MS);
  });

  it('never records a settled gate without a user id', () => {
    markInitialSyncSettledForSession('', 1_000);
    expect(isInitialSyncSettledForSession('', 2_000)).toBe(false);
  });
});
