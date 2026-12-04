import { describe, expect, it } from 'vitest';

import {
  dedupeCarePlanItemsByLabel,
  mergeCarePlanItems
} from './mergeCarePlanItems';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

const base = (
  overrides: Partial<ShiftCarePlanItemDTO> &
    Pick<ShiftCarePlanItemDTO, 'id' | 'sourceLabelKey' | 'label'>
): ShiftCarePlanItemDTO => ({
  snapshotId: 'snap',
  visitId: 'visit',
  clientId: 'client',
  frequencyKind: 'DAILY',
  commentRequired: false,
  status: 'PENDING',
  clientUpdatedAt: '2026-07-28T00:00:00.000Z',
  completedAt: null,
  completedByUserId: null,
  comment: null,
  ...overrides
});

describe('dedupeCarePlanItemsByLabel', () => {
  it('keeps one row per sourceLabelKey for DAILY items', () => {
    const items = [
      base({
        id: 'a1',
        sourceLabelKey: 'label-1',
        label: 'Medice PCM 500 MG',
        clientUpdatedAt: '2026-07-28T01:00:00.000Z'
      }),
      base({
        id: 'a2',
        sourceLabelKey: 'label-1',
        label: 'Medice PCM 500 MG',
        clientUpdatedAt: '2026-07-28T00:00:00.000Z'
      }),
      base({
        id: 'b1',
        sourceLabelKey: 'label-2',
        label: 'take dinner early'
      })
    ];

    const result = dedupeCarePlanItemsByLabel(items);
    expect(result).toHaveLength(2);
    expect(result.find((i) => i.sourceLabelKey === 'label-1')?.id).toBe('a1');
  });

  it('prefers COMPLETED over PENDING for the same label', () => {
    const items = [
      base({
        id: 'pending',
        sourceLabelKey: 'label-1',
        label: 'Med',
        status: 'PENDING',
        clientUpdatedAt: '2026-07-28T03:00:00.000Z'
      }),
      base({
        id: 'done',
        sourceLabelKey: 'label-1',
        label: 'Med',
        status: 'COMPLETED',
        comment: 'done',
        commentRequired: true,
        clientUpdatedAt: '2026-07-28T01:00:00.000Z'
      })
    ];
    const result = dedupeCarePlanItemsByLabel(items);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('done');
  });
});

describe('mergeCarePlanItems', () => {
  it('dedupes when local and server use different ids for the same label', () => {
    const local = [
      base({ id: 'local-1', sourceLabelKey: 'label-1', label: 'Med' })
    ];
    const server = [
      base({
        id: 'server-1',
        sourceLabelKey: 'label-1',
        label: 'Med',
        clientUpdatedAt: '2026-07-28T02:00:00.000Z'
      })
    ];
    const merged = mergeCarePlanItems(local, server);
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('server-1');
  });

  it('rekeys local item IDs to server-canonical IDs on merge', () => {
    const local = [
      base({
        id: 'local-uuid-1',
        sourceLabelKey: 'label-A',
        label: 'Shower assist',
        status: 'COMPLETED',
        comment: 'Helped with shower',
        clientUpdatedAt: '2026-07-28T05:00:00.000Z'
      })
    ];
    const server = [
      base({
        id: 'server-uuid-1',
        sourceLabelKey: 'label-A',
        label: 'Shower assist',
        status: 'PENDING',
        clientUpdatedAt: '2026-07-28T02:00:00.000Z'
      })
    ];
    const merged = mergeCarePlanItems(local, server);
    expect(merged).toHaveLength(1);
    // Should use server ID but local data (newer timestamp + COMPLETED wins)
    expect(merged[0].id).toBe('server-uuid-1');
    expect(merged[0].status).toBe('COMPLETED');
    expect(merged[0].comment).toBe('Helped with shower');
  });

  it('preserves items that only exist locally (no server match)', () => {
    const local = [
      base({ id: 'local-only', sourceLabelKey: 'label-X', label: 'Extra task' })
    ];
    const server = [
      base({ id: 'server-1', sourceLabelKey: 'label-Y', label: 'Other task' })
    ];
    const merged = mergeCarePlanItems(local, server);
    expect(merged).toHaveLength(2);
    expect(merged.find((i) => i.id === 'local-only')).toBeDefined();
    expect(merged.find((i) => i.id === 'server-1')).toBeDefined();
  });

  it('handles identical IDs correctly (no rekeying needed)', () => {
    const local = [
      base({
        id: 'same-uuid',
        sourceLabelKey: 'label-1',
        label: 'Med',
        status: 'COMPLETED',
        clientUpdatedAt: '2026-07-28T03:00:00.000Z'
      })
    ];
    const server = [
      base({
        id: 'same-uuid',
        sourceLabelKey: 'label-1',
        label: 'Med',
        status: 'PENDING',
        clientUpdatedAt: '2026-07-28T01:00:00.000Z'
      })
    ];
    const merged = mergeCarePlanItems(local, server);
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('same-uuid');
    expect(merged[0].status).toBe('COMPLETED');
  });
});
