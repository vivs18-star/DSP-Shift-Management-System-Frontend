import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  extractApiErrorMessage,
  extractBlackoutRejection,
  isImmutableSnapshotConflict,
  isPermanentVisitSyncRejection
} from './permanentSyncRejection';

function axiosErr(
  status: number | undefined,
  message: string | string[] | { message?: string },
  extra?: Record<string, unknown>
) {
  return new AxiosError(
    'Request failed',
    status != null ? String(status) : 'ERR_NETWORK',
    undefined,
    undefined,
    status != null
      ? {
          status,
          statusText: 'Error',
          headers: {},
          config: {} as never,
          data: { success: false, message, ...extra }
        }
      : undefined
  );
}

describe('isPermanentVisitSyncRejection', () => {
  it('treats overlap 400 as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(
        axiosErr(
          400,
          'Cannot end shift — the time range overlaps with another shift for this client. Please adjust start/end times.'
        )
      )
    ).toBe(true);
  });

  it('treats open-shift 400 as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(
        axiosErr(
          400,
          'There is already an open shift for this client today. Please clock out from that shift first.'
        )
      )
    ).toBe(true);
  });

  it('treats immutable snapshot 400 as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(
        axiosErr(
          400,
          'Snapshot already exists with a different hash; snapshots are immutable.'
        )
      )
    ).toBe(true);
  });

  it('does not treat network failures as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(axiosErr(undefined, 'Network Error'))
    ).toBe(false);
  });

  it('does not treat 500 as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(axiosErr(500, 'Internal server error'))
    ).toBe(false);
  });

  it('treats structured blackout 400 as permanent', () => {
    expect(
      isPermanentVisitSyncRejection(
        axiosErr(
          400,
          'You are in a blackout for "School hours test". Please explain the Clock-In.',
          {
            code: 'BLACKOUT_ACTIVE',
            blackoutId: 'c6886ce9-76a7-4ff7-ab38-9767903e625e',
            reason: 'School hours test'
          }
        )
      )
    ).toBe(true);
  });

  it('does not treat auth 403 as a blackout permanent rejection', () => {
    expect(
      isPermanentVisitSyncRejection(
        axiosErr(403, 'You are in a blackout for "School hours test".')
      )
    ).toBe(false);
  });
});

describe('extractBlackoutRejection', () => {
  it('reads top-level blackout fields from a 400 API envelope', () => {
    const details = extractBlackoutRejection(
      axiosErr(
        400,
        'You are in a blackout for "School hours test". Please explain the Clock-In.',
        {
          code: 'BLACKOUT_ACTIVE',
          blackoutId: 'c6886ce9-76a7-4ff7-ab38-9767903e625e',
          reason: 'School hours test'
        }
      )
    );
    expect(details).toEqual({
      code: 'BLACKOUT_ACTIVE',
      blackoutId: 'c6886ce9-76a7-4ff7-ab38-9767903e625e',
      reason: 'School hours test',
      message:
        'You are in a blackout for "School hours test". Please explain the Clock-In.'
    });
  });

  it('ignores 403 even if the message mentions blackout', () => {
    expect(
      extractBlackoutRejection(
        axiosErr(403, 'You are in a blackout for "School hours test".', {
          code: 'BLACKOUT_ACTIVE',
          blackoutId: 'c6886ce9-76a7-4ff7-ab38-9767903e625e'
        })
      )
    ).toBeNull();
  });

  it('ignores non-blackout 400s', () => {
    expect(
      extractBlackoutRejection(axiosErr(400, 'Cannot create shift'))
    ).toBeNull();
  });
});

describe('isImmutableSnapshotConflict', () => {
  it('detects immutable hash message', () => {
    expect(
      isImmutableSnapshotConflict(
        axiosErr(
          400,
          'Snapshot already exists with a different hash; snapshots are immutable.'
        )
      )
    ).toBe(true);
  });
});

describe('extractApiErrorMessage', () => {
  it('reads nested message object', () => {
    expect(
      extractApiErrorMessage(
        axiosErr(400, { message: 'Cannot end shift — overlaps with another' })
      )
    ).toContain('overlaps');
  });
});

describe('staffing clock-in denials', () => {
  it.each([
    'You already have an open shift. Allow 1 to 2 Care must be enabled by an admin to clock into a second client.',
    'You already have two open client shifts. Clock out of one before starting another.'
  ])('never queues a rejected clock-in offline: %s', (message) => {
    expect(isPermanentVisitSyncRejection(axiosErr(400, message))).toBe(true);
  });
});
