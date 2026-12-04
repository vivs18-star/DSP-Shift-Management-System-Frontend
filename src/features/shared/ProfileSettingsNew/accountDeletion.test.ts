import { describe, expect, it } from 'vitest';

import {
  buildAccountDeletionPayload,
  getPendingDeletionRequestedAt
} from './accountDeletion';

describe('getPendingDeletionRequestedAt', () => {
  it('returns the request date when a deletion request is pending', () => {
    expect(
      getPendingDeletionRequestedAt({
        pending: true,
        requestedAt: '2026-11-14T04:43:31.000Z',
        ticketId: 't1',
        ticketNumber: 'RG-0001',
        status: 'OPEN'
      })
    ).toBe('2026-11-14T04:43:31.000Z');
  });

  it('returns null when nothing is pending', () => {
    expect(
      getPendingDeletionRequestedAt({
        pending: false,
        requestedAt: null,
        ticketId: null,
        ticketNumber: null,
        status: null
      })
    ).toBeNull();
    expect(getPendingDeletionRequestedAt(undefined)).toBeNull();
  });
});

describe('buildAccountDeletionPayload', () => {
  it('omits a blank reason', () => {
    expect(buildAccountDeletionPayload('   ', 1000)).toEqual({});
  });

  it('trims and caps the reason at the API limit', () => {
    expect(buildAccountDeletionPayload('  moving on  ', 1000)).toEqual({
      reason: 'moving on'
    });
    expect(buildAccountDeletionPayload('abcdef', 3)).toEqual({ reason: 'abc' });
  });
});
