import { describe, expect, it } from 'vitest';

import {
  filterVisibleCarePlanItems,
  hiddenLinkedItemLabels,
  isCarePlanItemChecked,
  linkAncestorIds,
  showWhenCheckedIdsOf,
  type CarePlanLinkOption
} from './carePlanLinkage';
import { getUncheckedRequiredItems } from './shiftCarePlanValidation';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

const options: CarePlanLinkOption[] = [
  {
    id: 'biting',
    label: 'Biting Risk',
    metadata: { showWhenCheckedItemIds: ['prevent', 'report'] }
  },
  { id: 'prevent', label: 'Did you attempt to prevent it?' },
  { id: 'report', label: 'Would you like to file a report?' },
  { id: 'meds', label: 'Take medication' }
];

function item(
  label: string,
  status = 'PENDING',
  overrides: Partial<ShiftCarePlanItemDTO> = {}
): ShiftCarePlanItemDTO {
  return {
    id: label,
    snapshotId: 'snap-1',
    visitId: 'visit-1',
    clientId: 'client-1',
    sourceLabelKey: label,
    label,
    frequencyKind: 'ONCE_PER_SHIFT',
    commentRequired: false,
    status,
    clientUpdatedAt: '2026-08-12T00:00:00.000Z',
    ...overrides
  };
}

describe('showWhenCheckedIdsOf', () => {
  it('tolerates missing or malformed metadata', () => {
    expect(showWhenCheckedIdsOf({ metadata: null })).toEqual([]);
    expect(showWhenCheckedIdsOf({ metadata: { showWhenCheckedItemIds: 'x' } })).toEqual([]);
    expect(
      showWhenCheckedIdsOf({ metadata: { showWhenCheckedItemIds: ['a', 3, ''] } })
    ).toEqual(['a']);
  });
});

describe('isCarePlanItemChecked', () => {
  it('treats PENDING and SKIPPED as unchecked', () => {
    expect(isCarePlanItemChecked({ label: 'a', status: 'PENDING' })).toBe(false);
    expect(isCarePlanItemChecked({ label: 'a', status: 'SKIPPED' })).toBe(false);
    expect(isCarePlanItemChecked({ label: 'a', status: 'COMPLETED' })).toBe(true);
    expect(isCarePlanItemChecked({ label: 'a', status: 'PROMPTED' })).toBe(true);
  });
});

describe('hiddenLinkedItemLabels / filterVisibleCarePlanItems', () => {
  it('hides linked items while the trigger is unchecked', () => {
    const items = [
      item('Biting Risk'),
      item('Did you attempt to prevent it?'),
      item('Would you like to file a report?'),
      item('Take medication')
    ];
    expect([...hiddenLinkedItemLabels(items, options)].sort()).toEqual([
      'did you attempt to prevent it?',
      'would you like to file a report?'
    ]);
    expect(filterVisibleCarePlanItems(items, options).map((i) => i.label)).toEqual([
      'Biting Risk',
      'Take medication'
    ]);
  });

  it('reveals linked items when the trigger is checked', () => {
    const items = [
      item('Biting Risk', 'COMPLETED'),
      item('Did you attempt to prevent it?'),
      item('Would you like to file a report?')
    ];
    expect(filterVisibleCarePlanItems(items, options)).toHaveLength(3);
  });

  it('shows linked items whose trigger is not on the shift', () => {
    const items = [item('Did you attempt to prevent it?')];
    expect(filterVisibleCarePlanItems(items, options)).toHaveLength(1);
  });

  it('keeps everything when there are no options', () => {
    const items = [item('Biting Risk'), item('Did you attempt to prevent it?')];
    expect(filterVisibleCarePlanItems(items, undefined)).toBe(items);
  });

  it('only requires a revealed item while its trigger is checked', () => {
    const required = { isRequired: true };
    const unchecked = [
      item('Biting Risk'),
      item('Did you attempt to prevent it?', 'PENDING', required)
    ];
    expect(
      getUncheckedRequiredItems(filterVisibleCarePlanItems(unchecked, options))
    ).toHaveLength(0);

    const checked = [
      item('Biting Risk', 'COMPLETED'),
      item('Did you attempt to prevent it?', 'PENDING', required)
    ];
    expect(
      getUncheckedRequiredItems(
        filterVisibleCarePlanItems(checked, options)
      ).map((i) => i.label)
    ).toEqual(['Did you attempt to prevent it?']);
  });
});

describe('linkAncestorIds', () => {
  it('collects every item that reveals the given item, directly or not', () => {
    const chain = [
      { id: 'a', metadata: { showWhenCheckedItemIds: ['b'] } },
      { id: 'b', metadata: { showWhenCheckedItemIds: ['c'] } },
      { id: 'c' },
      { id: 'd' }
    ];
    expect([...linkAncestorIds('c', chain)].sort()).toEqual(['a', 'b', 'c']);
    expect([...linkAncestorIds('d', chain)]).toEqual(['d']);
  });
});
