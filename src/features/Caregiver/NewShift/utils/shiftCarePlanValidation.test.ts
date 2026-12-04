import { describe, expect, it } from 'vitest';

import {
  areShiftCarePlanItemsIncomplete,
  getCategoriesMissingSectionSummary,
  getUncheckedRequiredItems,
  isShiftCarePlanItemIncomplete
} from './shiftCarePlanValidation';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

function item(
  overrides: Partial<ShiftCarePlanItemDTO> = {}
): ShiftCarePlanItemDTO {
  return {
    id: 'item-1',
    snapshotId: 'snap-1',
    visitId: 'visit-1',
    clientId: 'client-1',
    sourceLabelKey: 'label-1',
    label: 'Take medication',
    frequencyKind: 'ONCE_PER_SHIFT',
    commentRequired: false,
    status: 'PENDING',
    clientUpdatedAt: '2026-08-12T00:00:00.000Z',
    ...overrides
  };
}

describe('isShiftCarePlanItemIncomplete', () => {
  it('treats pending items as incomplete without category settings', () => {
    expect(isShiftCarePlanItemIncomplete(item())).toBe(true);
  });

  it('allows pending when category does not require change', () => {
    const map = new Map([
      [
        'GOALS',
        {
          key: 'GOALS',
          statusOptions: [
            { key: 'PENDING', label: 'Pending', requireChange: false },
            { key: 'COMPLETED', label: 'Completed' }
          ]
        }
      ]
    ]);
    expect(
      isShiftCarePlanItemIncomplete(
        item({ status: 'PENDING', category: 'GOALS' }),
        map
      )
    ).toBe(false);
  });

  it('blocks pending when category requires change', () => {
    const map = new Map([
      [
        'GOALS',
        {
          key: 'GOALS',
          statusOptions: [
            { key: 'PENDING', label: 'Pending', requireChange: true },
            { key: 'COMPLETED', label: 'Completed' }
          ]
        }
      ]
    ]);
    expect(
      isShiftCarePlanItemIncomplete(
        item({ status: 'PENDING', category: 'GOALS' }),
        map
      )
    ).toBe(true);
  });

  it('treats completed items without extra requirements as complete', () => {
    expect(isShiftCarePlanItemIncomplete(item({ status: 'COMPLETED' }))).toBe(
      false
    );
  });

  it('treats skipped items as complete without a comment (checkbox workflow, auto-skip on clock-out)', () => {
    expect(isShiftCarePlanItemIncomplete(item({ status: 'SKIPPED' }))).toBe(
      false
    );
    expect(
      isShiftCarePlanItemIncomplete(
        item({ status: 'SKIPPED', commentRequired: true })
      )
    ).toBe(false);
    expect(
      isShiftCarePlanItemIncomplete(
        item({
          status: 'SKIPPED',
          commentRequired: true,
          timeRequired: true
        })
      )
    ).toBe(false);
    expect(
      isShiftCarePlanItemIncomplete(
        item({ status: 'SKIPPED', comment: 'Client declined' })
      )
    ).toBe(false);
    expect(
      isShiftCarePlanItemIncomplete(
        item({
          status: 'SKIPPED',
          comment: 'Client declined',
          completedAt: '2026-08-25T12:00:00.000Z'
        })
      )
    ).toBe(false);
  });

  it('ignores Array.some index when used as a bare callback', () => {
    // Regression: `.some(isShiftCarePlanItemIncomplete)` passes the index as
    // the 2nd arg; a truthy number must not be treated as a settings Map.
    const completed = item({ id: 'a', status: 'COMPLETED' });
    const fakeIndex = 1 as unknown as Map<string, never>;
    expect(isShiftCarePlanItemIncomplete(completed, fakeIndex)).toBe(false);
  });
});

describe('areShiftCarePlanItemsIncomplete', () => {
  it('is true when any item is still pending', () => {
    expect(
      areShiftCarePlanItemsIncomplete([
        item({ id: 'done', status: 'COMPLETED' }),
        item({ id: 'open' })
      ])
    ).toBe(true);
  });

  it('is false when every item is complete', () => {
    expect(
      areShiftCarePlanItemsIncomplete([
        item({ id: 'done', status: 'COMPLETED' })
      ])
    ).toBe(false);
  });
});

describe('One Summary for Entire Section', () => {
  const noteRequired = item({
    id: 'a',
    category: 'CHECKLIST',
    status: 'COMPLETED',
    commentRequired: true
  });

  it('keeps per-item notes required for legacy snapshots', () => {
    expect(areShiftCarePlanItemsIncomplete([noteRequired])).toBe(true);
    expect(
      areShiftCarePlanItemsIncomplete([noteRequired], undefined, {
        oneSummaryCategories: []
      })
    ).toBe(true);
  });

  it('does not require per-item notes but requires the section summary', () => {
    const state = { oneSummaryCategories: ['CHECKLIST'] };
    expect(
      isShiftCarePlanItemIncomplete(noteRequired, undefined, ['CHECKLIST'])
    ).toBe(false);
    expect(getCategoriesMissingSectionSummary([noteRequired], state)).toEqual([
      'CHECKLIST'
    ]);
    expect(
      areShiftCarePlanItemsIncomplete([noteRequired], undefined, state)
    ).toBe(true);
  });

  it('is complete once the section summary is written', () => {
    expect(
      areShiftCarePlanItemsIncomplete([noteRequired], undefined, {
        oneSummaryCategories: ['CHECKLIST'],
        sectionSummaries: { checklist: ' Helped with all items ' }
      })
    ).toBe(false);
  });

  it('keeps the summary optional when no item requires a note', () => {
    expect(
      getCategoriesMissingSectionSummary(
        [item({ status: 'COMPLETED', commentRequired: false })],
        { oneSummaryCategories: ['CHECKLIST'], sectionSummaries: null }
      )
    ).toEqual([]);
  });

  it('uses category status settings to decide if the summary is required', () => {
    const map = new Map([
      [
        'CHECKLIST',
        {
          key: 'CHECKLIST',
          statusOptions: [
            { key: 'PENDING', label: 'Pending' },
            { key: 'COMPLETED', label: 'Completed', requireComment: true }
          ]
        }
      ]
    ]);
    expect(
      getCategoriesMissingSectionSummary(
        [item({ status: 'COMPLETED', commentRequired: false })],
        { oneSummaryCategories: ['CHECKLIST'] },
        map
      )
    ).toEqual(['CHECKLIST']);
  });
});

describe('getUncheckedRequiredItems', () => {
  it('lists required items that are still unchecked', () => {
    const missing = getUncheckedRequiredItems([
      item({ id: 'req-open', label: 'Meds', isRequired: true }),
      item({ id: 'req-done', isRequired: true, status: 'COMPLETED' }),
      item({ id: 'optional-open', isRequired: false })
    ]);
    expect(missing.map((row) => row.label)).toEqual(['Meds']);
  });

  it('treats a required item as satisfied once it is checked', () => {
    expect(
      getUncheckedRequiredItems([
        item({ isRequired: true, status: 'COMPLETED' })
      ])
    ).toEqual([]);
  });

  it('marks unchecked required items incomplete even when Pending is accepted', () => {
    const map = new Map([
      [
        'CHECKLIST',
        {
          key: 'CHECKLIST',
          statusOptions: [
            { key: 'PENDING', label: 'Pending', requireChange: false },
            { key: 'COMPLETED', label: 'Completed' }
          ]
        }
      ]
    ]);
    expect(
      isShiftCarePlanItemIncomplete(
        item({ isRequired: true, category: 'CHECKLIST' }),
        map
      )
    ).toBe(true);
    expect(
      isShiftCarePlanItemIncomplete(item({ category: 'CHECKLIST' }), map)
    ).toBe(false);
  });
});
