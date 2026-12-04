import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { SystemConfigLookupItem } from '@api/types/systemConfig.dto';
import { optionParentIds } from '@features/admin/Clients/utils/carePlanAssignable';

export const UNGROUPED_SUBCATEGORY_ID = '__ungrouped__';

export type CarePlanSubcategoryGroup = {
  id: string;
  label: string;
  items: ShiftCarePlanItemDTO[];
};

function parentsOfSourceKey(
  sourceLabelKey: string,
  optionsById: Map<string, SystemConfigLookupItem>
): Array<{ id: string; label: string }> {
  const option = optionsById.get(sourceLabelKey);
  if (!option) return [];
  const parents: Array<{ id: string; label: string }> = [];
  for (const parentId of optionParentIds(option)) {
    const parent = optionsById.get(parentId);
    if (parent) parents.push({ id: parent.id, label: parent.label });
  }
  return parents;
}

/**
 * Group shift checklist items by their catalog parent (subcategory).
 * An item with several parents is listed under each of them; it is the same
 * item object (same id), so its checkbox state is shared across every group.
 * Items without a resolvable parent stay in an ungrouped bucket.
 */
export function groupItemsBySubcategory(
  items: ShiftCarePlanItemDTO[],
  options: SystemConfigLookupItem[] | undefined,
  ungroupedLabel: string
): { hasSubcategories: boolean; groups: CarePlanSubcategoryGroup[] } {
  const optionsById = new Map((options ?? []).map((row) => [row.id, row]));
  const named = new Map<string, CarePlanSubcategoryGroup>();
  const ungrouped: ShiftCarePlanItemDTO[] = [];

  for (const item of items) {
    const parents = parentsOfSourceKey(item.sourceLabelKey, optionsById);
    if (parents.length === 0) {
      ungrouped.push(item);
      continue;
    }
    for (const parent of parents) {
      const existing = named.get(parent.id);
      if (existing) {
        if (!existing.items.some((row) => row.id === item.id)) {
          existing.items.push(item);
        }
      } else {
        named.set(parent.id, {
          id: parent.id,
          label: parent.label,
          items: [item]
        });
      }
    }
  }

  const groups = [...named.values()].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  if (ungrouped.length > 0) {
    groups.push({
      id: UNGROUPED_SUBCATEGORY_ID,
      label: ungroupedLabel,
      items: ungrouped
    });
  }

  return {
    hasSubcategories:
      named.size >= 2 || (named.size === 1 && ungrouped.length > 0),
    groups
  };
}
