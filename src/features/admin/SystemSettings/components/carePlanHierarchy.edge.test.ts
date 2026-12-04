/**
 * Frontend edge-case coverage for care-supports hierarchy helpers and the
 * drag-reorder list transform used by CarePlanCategoriesTab.
 *
 * Pure-function tests — no PHI, no network.
 */
import { arrayMove } from '@dnd-kit/sortable';
import { describe, expect, it } from 'vitest';

import type { SystemConfigItem } from '@api/types/systemConfig.dto';

const MAX_DEPTH = 3;

function optionCategoryKey(item: SystemConfigItem): string {
  const raw = String(item.metadata?.categoryKey ?? '')
    .trim()
    .toUpperCase();
  return raw || 'CHECKLIST';
}

function optionIsParent(item: SystemConfigItem): boolean {
  return item.metadata?.isParent === true;
}

function optionParentId(item: SystemConfigItem): string | null {
  const raw = item.metadata?.parentId;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

function buildDepthMap(items: SystemConfigItem[]): Map<string, number> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const depths = new Map<string, number>();

  const depthOf = (item: SystemConfigItem, seen: Set<string>): number => {
    const cached = depths.get(item.id);
    if (cached) return cached;
    const parentId = optionParentId(item);
    const parent =
      parentId && parentId !== item.id ? byId.get(parentId) : undefined;
    const depth =
      parent && !seen.has(parent.id) ? depthOf(parent, seen) + 1 : 1;
    depths.set(item.id, depth);
    return depth;
  };

  for (const item of items) depthOf(item, new Set([item.id]));
  return depths;
}

function collectDescendantIds(
  items: SystemConfigItem[],
  rootId: string
): Set<string> {
  const childrenByParent = new Map<string, SystemConfigItem[]>();
  for (const item of items) {
    const parentId = optionParentId(item);
    if (!parentId || parentId === item.id) continue;
    const bucket = childrenByParent.get(parentId) ?? [];
    bucket.push(item);
    childrenByParent.set(parentId, bucket);
  }

  const descendants = new Set<string>();
  const walk = (id: string) => {
    for (const child of childrenByParent.get(id) ?? []) {
      if (descendants.has(child.id)) continue;
      descendants.add(child.id);
      walk(child.id);
    }
  };
  walk(rootId);
  return descendants;
}

function parentOptionsForCategory(
  items: SystemConfigItem[],
  categoryKey: string,
  excludeId?: string
) {
  const depthById = buildDepthMap(items);
  const blocked = excludeId
    ? collectDescendantIds(items, excludeId)
    : new Set<string>();

  return items.filter((item) => {
    if (optionCategoryKey(item) !== categoryKey) return false;
    if (!optionIsParent(item)) return false;
    if (item.id === excludeId || blocked.has(item.id)) return false;
    return (depthById.get(item.id) ?? 1) < MAX_DEPTH;
  });
}

function item(
  id: string,
  label: string,
  opts: {
    categoryKey?: string;
    isParent?: boolean;
    parentId?: string | null;
  } = {}
): SystemConfigItem {
  return {
    id,
    orgId: 'org',
    category: 'CARE_PLAN_OPTION',
    label,
    isSystem: false,
    isActive: true,
    sortOrder: 0,
    metadata: {
      categoryKey: opts.categoryKey ?? 'SUPPORT_NEEDS_ADL_IADL',
      isParent: opts.isParent === true,
      parentId: opts.parentId ?? null
    },
    createdAt: '',
    updatedAt: ''
  } as SystemConfigItem;
}

describe('CarePlanCategoriesTab drag reorder transform', () => {
  it('moves an item from index 0 to the end', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(arrayMove(ids, 0, 3)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('moves an item from the end to the front', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(arrayMove(ids, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('is a no-op when indices match', () => {
    const ids = ['a', 'b', 'c'];
    expect(arrayMove(ids, 1, 1)).toEqual(['a', 'b', 'c']);
  });

  it('swaps adjacent items', () => {
    const ids = ['checklist', 'adl', 'risks', 'outcomes'];
    expect(arrayMove(ids, 1, 2)).toEqual([
      'checklist',
      'risks',
      'adl',
      'outcomes'
    ]);
  });
});

describe('CarePlanOptionsTab parent-change edge cases', () => {
  const adls = item('adl', 'ADLs & IADLs', { isParent: true });
  const dressing = item('dress', 'Dressing', {
    isParent: true,
    parentId: 'adl'
  });
  const mobility = item('mob', 'Mobility', { parentId: 'dress' });
  const bathing = item('bath', 'Bathing', { parentId: 'adl' });
  const riskParent = item('risk', 'Health & Medical', {
    categoryKey: 'IDENTIFIED_RISKS',
    isParent: true
  });
  const tree = [adls, dressing, mobility, bathing, riskParent];

  it('computes depths for a 3-level tree', () => {
    const depths = buildDepthMap(tree);
    expect(depths.get('adl')).toBe(1);
    expect(depths.get('dress')).toBe(2);
    expect(depths.get('mob')).toBe(3);
    expect(depths.get('bath')).toBe(2);
  });

  it('collects all descendants when editing a mid-level parent', () => {
    expect([...collectDescendantIds(tree, 'adl')].sort()).toEqual([
      'bath',
      'dress',
      'mob'
    ]);
    expect([...collectDescendantIds(tree, 'dress')]).toEqual(['mob']);
  });

  it('excludes self and descendants from parent options (no cycles)', () => {
    const opts = parentOptionsForCategory(
      tree,
      'SUPPORT_NEEDS_ADL_IADL',
      'adl'
    );
    expect(opts.map((o) => o.id)).toEqual([]);
  });

  it('lets Mobility move under ADLs but not under itself', () => {
    const opts = parentOptionsForCategory(
      tree,
      'SUPPORT_NEEDS_ADL_IADL',
      'mob'
    );
    expect(opts.map((o) => o.id).sort()).toEqual(['adl', 'dress']);
  });

  it('hides depth-3 parents from the parent picker (max depth 3)', () => {
    const deepParent = item('deep', 'Deep Parent', {
      isParent: true,
      parentId: 'dress'
    });
    const opts = parentOptionsForCategory(
      [...tree, deepParent],
      'SUPPORT_NEEDS_ADL_IADL'
    );
    expect(opts.map((o) => o.id)).not.toContain('deep');
    expect(opts.map((o) => o.id)).toContain('dress');
  });

  it('scopes parent options to the same category', () => {
    const opts = parentOptionsForCategory(tree, 'IDENTIFIED_RISKS');
    expect(opts.map((o) => o.id)).toEqual(['risk']);
  });

  it('excludes non-parent leaves from the parent picker', () => {
    const opts = parentOptionsForCategory(tree, 'SUPPORT_NEEDS_ADL_IADL');
    expect(opts.map((o) => o.id)).not.toContain('mob');
    expect(opts.map((o) => o.id)).not.toContain('bath');
  });
});
