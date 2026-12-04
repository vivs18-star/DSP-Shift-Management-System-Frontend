import { AdminDashboardQuickActionGroupDTO } from '@api/types/dashboard.dto';
import {
  FlatSidebarMenuItem,
  SidebarSectionKey,
  SIDEBAR_SECTIONS,
  groupFlatMenuItemsBySidebarSection
} from '@config/sidebarConfig';

export type QuickActionDisplayGroup = {
  /** Stable React key (API category or sidebar section key). */
  key: string;
  /** Matching admin sidebar section, used to translate the header. */
  sectionKey: SidebarSectionKey | null;
  /** Header label supplied by the API (null when grouped locally). */
  label: string | null;
  items: FlatSidebarMenuItem[];
};

/** `COMPLIANCE_TRAINING` -> `complianceTraining` when it is a known section. */
export const quickActionCategoryToSectionKey = (
  category: string
): SidebarSectionKey | null => {
  const camel = category
    .toLowerCase()
    .replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
  return (SIDEBAR_SECTIONS as readonly string[]).includes(camel)
    ? (camel as SidebarSectionKey)
    : null;
};

/**
 * Builds the dashboard Quick Actions sections.
 *
 * When the API sends `quickActionGroups`, sections follow the API order (left
 * nav order) and use its header labels. Tiles always come from the locally
 * permitted sidebar items (so every tile has an icon and a route that exists
 * here); API paths without a local route are skipped, and local items the API
 * did not list are added to their sidebar section. Tiles are sorted
 * alphabetically (case-insensitive) by their displayed label.
 *
 * Without grouped data (older API, empty or missing field) it falls back to
 * grouping the local items by sidebar section.
 */
export function buildQuickActionDisplayGroups(
  items: FlatSidebarMenuItem[],
  apiGroups: AdminDashboardQuickActionGroupDTO[] | null | undefined,
  getLabel: (item: FlatSidebarMenuItem) => string
): QuickActionDisplayGroup[] {
  const compare = (a: FlatSidebarMenuItem, b: FlatSidebarMenuItem) =>
    getLabel(a).localeCompare(getLabel(b), undefined, {
      sensitivity: 'base',
      numeric: true
    });

  const localGroups = groupFlatMenuItemsBySidebarSection(items, compare);

  if (!Array.isArray(apiGroups) || apiGroups.length === 0) {
    return localGroups.map((group) => ({
      key: group.sectionKey,
      sectionKey: group.sectionKey,
      label: null,
      items: group.items
    }));
  }

  const itemsByPath = new Map(items.map((item) => [item.path, item]));
  const usedPaths = new Set<string>();
  const groups: QuickActionDisplayGroup[] = [];

  for (const apiGroup of apiGroups) {
    if (!apiGroup) continue;
    const groupItems: FlatSidebarMenuItem[] = [];
    for (const apiItem of apiGroup.items ?? []) {
      const local = apiItem?.path ? itemsByPath.get(apiItem.path) : undefined;
      if (!local || usedPaths.has(local.path)) continue;
      usedPaths.add(local.path);
      groupItems.push(local);
    }
    const category = String(apiGroup.category ?? '');
    groups.push({
      key: category || apiGroup.label,
      sectionKey: quickActionCategoryToSectionKey(category),
      label: apiGroup.label ?? null,
      items: groupItems
    });
  }

  for (const localGroup of localGroups) {
    const leftovers = localGroup.items.filter(
      (item) => !usedPaths.has(item.path)
    );
    if (leftovers.length === 0) continue;
    const target = groups.find(
      (group) => group.sectionKey === localGroup.sectionKey
    );
    if (target) {
      target.items.push(...leftovers);
    } else {
      groups.push({
        key: localGroup.sectionKey,
        sectionKey: localGroup.sectionKey,
        label: null,
        items: leftovers
      });
    }
  }

  return groups
    .filter((group) => group.items.length > 0)
    .map((group) => ({ ...group, items: [...group.items].sort(compare) }));
}
