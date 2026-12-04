/**
 * Care-supports hierarchy: only leaf catalog options (no sub-items) may be
 * assigned as checklist items. Parents with children are headers only.
 */

export type CarePlanHierarchyOption = {
  id: string;
  label: string;
  metadata?: {
    parentId?: string | null;
    /** Every parent the item sits under (an item may have several). */
    parentIds?: unknown;
    isParent?: boolean;
  } | null;
};

/**
 * All parent ids of a catalog option, de-duplicated and without
 * self-references. `metadata.parentIds` is the source of truth; a legacy
 * single `metadata.parentId` is folded in so old rows keep their parent.
 */
export function optionParentIds(item: CarePlanHierarchyOption): string[] {
  const ids: string[] = [];
  const push = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const id = raw.trim();
    if (!id || id === item.id || ids.includes(id)) return;
    ids.push(id);
  };
  const list = item.metadata?.parentIds;
  if (Array.isArray(list)) list.forEach(push);
  push(item.metadata?.parentId);
  return ids;
}

/** First (primary) parent id of a catalog option, if any. */
export function optionParentId(item: CarePlanHierarchyOption): string | null {
  return optionParentIds(item)[0] ?? null;
}

/** Catalog option ids that have at least one child pointing at them. */
export function catalogParentIdsWithChildren(
  options: CarePlanHierarchyOption[]
): Set<string> {
  const byId = new Set(options.map((item) => item.id));
  const parents = new Set<string>();
  for (const item of options) {
    for (const parentId of optionParentIds(item)) {
      if (!byId.has(parentId)) continue;
      parents.add(parentId);
    }
  }
  return parents;
}

/** Lowercased labels of catalog options that currently have sub-items. */
export function nonAssignableCatalogLabels(
  options: CarePlanHierarchyOption[]
): Set<string> {
  const parentIds = catalogParentIdsWithChildren(options);
  const labels = new Set<string>();
  for (const item of options) {
    if (!parentIds.has(item.id)) continue;
    const label = item.label.trim().toLowerCase();
    if (label) labels.add(label);
  }
  return labels;
}

export function isAssignableCarePlanOption(
  item: CarePlanHierarchyOption,
  parentIdsWithChildren: Set<string> = catalogParentIdsWithChildren([item])
): boolean {
  return !parentIdsWithChildren.has(item.id);
}

export function isNonAssignableCarePlanLabel(
  label: string,
  blockedLabels: Set<string>
): boolean {
  return blockedLabels.has(label.trim().toLowerCase());
}

export function excludeNonAssignableCarePlanItems<T extends { label: string }>(
  items: T[],
  options: CarePlanHierarchyOption[]
): T[] {
  if (!options.length) return items;
  const blocked = nonAssignableCatalogLabels(options);
  if (blocked.size === 0) return items;
  return items.filter(
    (item) => !isNonAssignableCarePlanLabel(item.label, blocked)
  );
}
