import { describe, expect, it } from 'vitest';

import { groupItemsBySubcategory } from './shiftCarePlanSubcategories';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { SystemConfigLookupItem } from '@api/types/systemConfig.dto';

function option(
  id: string,
  label: string,
  parentId?: string
): SystemConfigLookupItem {
  return {
    id,
    category: 'CARE_PLAN_OPTION',
    label,
    sortOrder: 0,
    metadata: parentId ? { parentId } : {}
  };
}

function item(
  id: string,
  label: string,
  sourceLabelKey: string
): ShiftCarePlanItemDTO {
  return {
    id,
    snapshotId: 'snap',
    visitId: 'visit',
    clientId: 'client',
    sourceLabelKey,
    label,
    frequencyKind: 'ONCE_PER_SHIFT',
    commentRequired: false,
    status: 'PENDING',
    clientUpdatedAt: '2026-01-01T00:00:00.000Z'
  };
}

describe('groupItemsBySubcategory', () => {
  const options = [
    option('safety', 'Safety'),
    option('choke', 'Choking hazards', 'safety'),
    option('env', 'Environmental Safety', 'safety'),
    option('comm', 'Communication')
  ];

  it('groups assigned items under their catalog parent', () => {
    const result = groupItemsBySubcategory(
      [
        item('1', 'Choking hazards', 'choke'),
        item('2', 'Environmental Safety', 'env'),
        item('3', 'Communication', 'comm')
      ],
      options,
      'Other items'
    );

    expect(result.hasSubcategories).toBe(true);
    expect(result.groups.map((group) => group.label)).toEqual([
      'Safety',
      'Other items'
    ]);
    expect(result.groups[0].items.map((row) => row.label)).toEqual([
      'Choking hazards',
      'Environmental Safety'
    ]);
  });

  it('skips the subcategory step when every item shares one parent', () => {
    const result = groupItemsBySubcategory(
      [
        item('1', 'Choking hazards', 'choke'),
        item('2', 'Environmental Safety', 'env')
      ],
      options,
      'Other items'
    );
    expect(result.hasSubcategories).toBe(false);
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].label).toBe('Safety');
  });

  it('lists an item with several parents under each parent, sharing one item', () => {
    const multiOptions: SystemConfigLookupItem[] = [
      ...options,
      {
        id: 'fall',
        category: 'CARE_PLAN_OPTION',
        label: 'Fall prevention',
        sortOrder: 0,
        metadata: { parentId: 'safety', parentIds: ['safety', 'comm'] }
      }
    ];
    const fall = item('9', 'Fall prevention', 'fall');
    const result = groupItemsBySubcategory(
      [item('1', 'Choking hazards', 'choke'), fall],
      multiOptions,
      'Other items'
    );

    expect(result.hasSubcategories).toBe(true);
    expect(result.groups.map((group) => group.label)).toEqual([
      'Communication',
      'Safety'
    ]);
    const comm = result.groups.find((group) => group.id === 'comm');
    const safety = result.groups.find((group) => group.id === 'safety');
    expect(comm?.items).toEqual([fall]);
    expect(safety?.items.map((row) => row.id)).toEqual(['1', '9']);
    // Same object in both areas, so one checkbox state.
    expect(comm?.items[0]).toBe(safety?.items[1]);
  });

  it('reads parentIds without a legacy parentId', () => {
    const result = groupItemsBySubcategory(
      [item('1', 'Fall prevention', 'fall')],
      [
        option('safety', 'Safety'),
        {
          id: 'fall',
          category: 'CARE_PLAN_OPTION',
          label: 'Fall prevention',
          sortOrder: 0,
          metadata: { parentIds: ['safety'] }
        }
      ],
      'Other items'
    );
    expect(result.groups.map((group) => group.id)).toEqual(['safety']);
  });
});
