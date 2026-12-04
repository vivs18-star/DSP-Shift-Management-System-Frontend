import { describe, expect, it } from 'vitest';

import { buildSnapshotBulkPayload } from './shiftCarePlanBulkPayload';

import type { LocalShiftCarePlanSnapshot } from './shiftCarePlan';

function snapshot(
  overrides: Partial<LocalShiftCarePlanSnapshot> = {}
): LocalShiftCarePlanSnapshot {
  return {
    id: 'snap-1',
    visitId: 'visit-1',
    clientId: 'client-1',
    sourceCarePlanLabelsHash: 'hash',
    sourceCarePlanVersion: null,
    createdAt: '2026-11-14T00:00:00.000Z',
    synced: 0,
    ...overrides
  };
}

describe('buildSnapshotBulkPayload sectionSummaries', () => {
  it('omits sectionSummaries for legacy snapshots', () => {
    const payload = buildSnapshotBulkPayload(snapshot(), []);
    expect(payload).not.toHaveProperty('sectionSummaries');
  });

  it('sends normalized summaries for one-summary categories', () => {
    const payload = buildSnapshotBulkPayload(
      snapshot({
        oneSummaryCategories: ['CHECKLIST'],
        sectionSummaries: { checklist: ' Helped with all items ' }
      }),
      []
    );
    expect(payload.sectionSummaries).toEqual({
      CHECKLIST: 'Helped with all items'
    });
  });

  it('sends a cleared summary as null and drops text for other categories', () => {
    const payload = buildSnapshotBulkPayload(
      snapshot({
        oneSummaryCategories: ['CHECKLIST'],
        sectionSummaries: { CHECKLIST: '  ', GOALS: 'not allowed' }
      }),
      []
    );
    expect(payload.sectionSummaries).toEqual({ CHECKLIST: null });
  });
});
