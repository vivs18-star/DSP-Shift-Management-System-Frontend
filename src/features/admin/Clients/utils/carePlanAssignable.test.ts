import { describe, expect, it } from 'vitest';

import {
  catalogParentIdsWithChildren,
  excludeNonAssignableCarePlanItems,
  isAssignableCarePlanOption,
  nonAssignableCatalogLabels,
  optionParentIds,
  type CarePlanHierarchyOption
} from './carePlanAssignable';

function option(
  id: string,
  label: string,
  parentId?: string | null
): CarePlanHierarchyOption {
  return {
    id,
    label,
    metadata: parentId ? { parentId, isParent: false } : { isParent: true }
  };
}

describe('carePlanAssignable', () => {
  const adls = option('adl', 'ADLs & IADLs');
  const dressing = option('dress', 'Dressing', 'adl');
  dressing.metadata = { parentId: 'adl', isParent: true };
  const mobility = option('mob', 'Mobility', 'dress');
  const safety = option('safe', 'Safety');
  const awareness = option('aware', 'Safety Awareness and Support', 'safe');
  const communication = option('comm', 'Communication');
  communication.metadata = { isParent: false };
  const tree = [adls, dressing, mobility, safety, awareness, communication];

  it('marks only options that have children as non-assignable', () => {
    const parents = catalogParentIdsWithChildren(tree);
    expect([...parents].sort()).toEqual(['adl', 'dress', 'safe']);
    expect(isAssignableCarePlanOption(adls, parents)).toBe(false);
    expect(isAssignableCarePlanOption(dressing, parents)).toBe(false);
    expect(isAssignableCarePlanOption(mobility, parents)).toBe(true);
    expect(isAssignableCarePlanOption(communication, parents)).toBe(true);
  });

  it('excludes parent labels from checklist item lists', () => {
    const items = [
      { id: '1', label: 'ADLs & IADLs' },
      { id: '2', label: 'Mobility' },
      { id: '3', label: 'Safety' },
      { id: '4', label: 'Safety Awareness and Support' }
    ];
    expect(
      excludeNonAssignableCarePlanItems(items, tree).map((i) => i.label)
    ).toEqual(['Mobility', 'Safety Awareness and Support']);
  });

  it('allows a parent with zero children to remain assignable', () => {
    const lonelyParent = option('lonely', 'Standalone Parent');
    lonelyParent.metadata = { isParent: true };
    expect(nonAssignableCatalogLabels([lonelyParent]).size).toBe(0);
    expect(
      isAssignableCarePlanOption(
        lonelyParent,
        catalogParentIdsWithChildren([lonelyParent])
      )
    ).toBe(true);
  });

  it('reads multiple parents and folds in a legacy parentId', () => {
    const multi: CarePlanHierarchyOption = {
      id: 'x',
      label: 'Shared',
      metadata: { parentIds: ['a', ' b ', 'a', 'x', 3], parentId: 'c' }
    };
    expect(optionParentIds(multi)).toEqual(['a', 'b', 'c']);
    expect(optionParentIds(option('y', 'Legacy', 'adl'))).toEqual(['adl']);
    expect(optionParentIds(option('z', 'Top'))).toEqual([]);
  });

  it('marks every parent of a multi-parent item as having children', () => {
    const shared: CarePlanHierarchyOption = {
      id: 'shared',
      label: 'Shared',
      metadata: { parentIds: ['adl', 'comm'] }
    };
    const parents = catalogParentIdsWithChildren([
      adls,
      communication,
      shared
    ]);
    expect([...parents].sort()).toEqual(['adl', 'comm']);
  });
});
