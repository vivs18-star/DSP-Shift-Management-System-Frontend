import { describe, expect, it } from 'vitest';

import type { NewShiftSchemaType } from '@/types/index';

import {
  buildSyncRejection,
  findLocalVisitForServerResult,
  isAwaitingSync,
  isValidClientVisitId,
  resolveOutcome,
  withStableClientVisitId,
  type BulkServerVisitResult
} from './visitSyncOutcome';

const CVID_A = '0b6f3c4e-5d1a-4c2b-9e8f-1a2b3c4d5e6f';
const CVID_B = '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f';
const SERVER_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

function visit(overrides: Partial<NewShiftSchemaType>): NewShiftSchemaType {
  return { synced: 0, ...overrides } as NewShiftSchemaType;
}

describe('resolveOutcome', () => {
  it('reads the per-row outcome', () => {
    expect(resolveOutcome({ outcome: 'rejected', id: SERVER_ID })).toBe(
      'rejected'
    );
    expect(resolveOutcome({ outcome: 'failed', id: null })).toBe('failed');
    expect(resolveOutcome({ outcome: 'saved', id: SERVER_ID })).toBe('saved');
  });

  it('falls back to saved/failed for older APIs', () => {
    expect(resolveOutcome({ id: SERVER_ID })).toBe('saved');
    expect(resolveOutcome({ id: null })).toBe('failed');
  });
});

describe('buildSyncRejection', () => {
  it('keeps the server reason and a default when empty', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    expect(
      buildSyncRejection(
        { id: null, reason: ' Locked ', code: 'X', httpStatus: 400 },
        now
      )
    ).toEqual({
      reason: 'Locked',
      code: 'X',
      httpStatus: 400,
      rejectedAt: now.toISOString()
    });
    expect(buildSyncRejection({ id: null }, now).reason).toBe(
      'The server rejected this shift.'
    );
  });

  it('rejected rows stop awaiting sync', () => {
    expect(isAwaitingSync(visit({}))).toBe(true);
    expect(
      isAwaitingSync(visit({ syncRejection: buildSyncRejection({ id: null }) }))
    ).toBe(false);
  });
});

describe('withStableClientVisitId', () => {
  it('keeps an existing valid id unchanged across retries', () => {
    const row = visit({ tempId: 3, clientVisitId: CVID_A });
    const first = withStableClientVisitId(row, () => CVID_B);
    const second = withStableClientVisitId(first.item, () => CVID_B);
    expect(first.minted).toBe(false);
    expect(first.item.clientVisitId).toBe(CVID_A);
    expect(second.item.clientVisitId).toBe(CVID_A);
  });

  it('mints one for legacy rows and then keeps it', () => {
    const row = visit({ tempId: 3 });
    const first = withStableClientVisitId(row, () => CVID_B);
    expect(first.minted).toBe(true);
    expect(first.item.clientVisitId).toBe(CVID_B);
    const second = withStableClientVisitId(first.item, () => CVID_A);
    expect(second.minted).toBe(false);
    expect(second.item.clientVisitId).toBe(CVID_B);
  });

  it('replaces a value the API would discard', () => {
    const row = visit({ tempId: 3, clientVisitId: 'not-a-uuid' });
    const result = withStableClientVisitId(row, () => CVID_B);
    expect(result.minted).toBe(true);
    expect(result.item.clientVisitId).toBe(CVID_B);
    expect(isValidClientVisitId(result.item.clientVisitId)).toBe(true);
  });

  it('mints a valid UUID by default', () => {
    const { item } = withStableClientVisitId(visit({ tempId: 1 }));
    expect(isValidClientVisitId(item.clientVisitId)).toBe(true);
  });
});

describe('findLocalVisitForServerResult', () => {
  const rows = () => [
    visit({ tempId: 1, id: 1, clientVisitId: CVID_A }),
    visit({ tempId: 2, id: 2, clientVisitId: CVID_B }),
    visit({ id: SERVER_ID })
  ];

  it('prefers clientVisitId over tempId', () => {
    const unsynced = rows();
    const used = new Set<number>();
    const result: BulkServerVisitResult = {
      id: 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      tempId: 1,
      clientVisitId: CVID_B
    };
    expect(findLocalVisitForServerResult(unsynced, result, used)).toBe(
      unsynced[1]
    );
    expect(used.has(1)).toBe(true);
  });

  it('matches reordered results by clientVisitId', () => {
    const unsynced = rows();
    const used = new Set<number>();
    expect(
      findLocalVisitForServerResult(
        unsynced,
        { id: null, clientVisitId: CVID_B, outcome: 'rejected' },
        used
      )
    ).toBe(unsynced[1]);
    expect(
      findLocalVisitForServerResult(
        unsynced,
        { id: null, clientVisitId: CVID_A.toUpperCase(), outcome: 'failed' },
        used
      )
    ).toBe(unsynced[0]);
  });

  it('falls back to tempId, then server id', () => {
    const unsynced = rows();
    const used = new Set<number>();
    expect(
      findLocalVisitForServerResult(unsynced, { id: null, tempId: 2 }, used)
    ).toBe(unsynced[1]);
    expect(
      findLocalVisitForServerResult(unsynced, { id: SERVER_ID }, used)
    ).toBe(unsynced[2]);
  });

  it('never matches the same local row twice', () => {
    const unsynced = rows();
    const used = new Set<number>();
    const result = { id: null, clientVisitId: CVID_A };
    expect(findLocalVisitForServerResult(unsynced, result, used)).toBe(
      unsynced[0]
    );
    expect(
      findLocalVisitForServerResult(unsynced, result, used)
    ).toBeUndefined();
  });

  it('returns undefined when nothing matches', () => {
    expect(
      findLocalVisitForServerResult(
        rows(),
        { id: null, tempId: 99 },
        new Set<number>()
      )
    ).toBeUndefined();
  });
});
