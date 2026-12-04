import { describe, expect, it } from 'vitest';

import {
  resolveVisitSyncWatermark,
  VISIT_SYNC_OVERLAP_MS
} from './visitSyncWatermark';

describe('resolveVisitSyncWatermark', () => {
  it('prefers server syncedAt minus overlap', () => {
    const syncedAt = '2026-11-03T12:00:00.000Z';
    const expected = new Date(
      Date.parse(syncedAt) - VISIT_SYNC_OVERLAP_MS
    ).toISOString();

    expect(
      resolveVisitSyncWatermark({
        syncedAt,
        visits: [{ updatedAt: '2026-11-03T11:59:00.000Z' }]
      })
    ).toBe(expected);
  });

  it('falls back to max updatedAt minus overlap when syncedAt is missing', () => {
    const expected = new Date(
      Date.parse('2026-11-03T11:50:00.000Z') - VISIT_SYNC_OVERLAP_MS
    ).toISOString();

    expect(
      resolveVisitSyncWatermark({
        visits: [
          { updatedAt: '2026-11-03T11:40:00.000Z' },
          { updatedAt: '2026-11-03T11:50:00.000Z' },
          { deletedAt: '2026-11-03T11:45:00.000Z' }
        ]
      })
    ).toBe(expected);
  });

  it('uses deletedAt when it is newer than updatedAt', () => {
    const expected = new Date(
      Date.parse('2026-11-03T11:55:00.000Z') - VISIT_SYNC_OVERLAP_MS
    ).toISOString();

    expect(
      resolveVisitSyncWatermark({
        visits: [
          {
            updatedAt: '2026-11-03T11:40:00.000Z',
            deletedAt: '2026-11-03T11:55:00.000Z'
          }
        ]
      })
    ).toBe(expected);
  });
});
