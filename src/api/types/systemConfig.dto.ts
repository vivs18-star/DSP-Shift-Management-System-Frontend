export type CarePlanCategoryStatusOptionMetadata = {
  key: string;
  label: string;
  isSystem?: boolean;
  requireComment?: boolean;
  requireTime?: boolean;
  commentHelpText?: string;
  timeHelpText?: string;
  requireChange?: boolean;
};

export type SystemConfigMetadata = {
  key?: string;
  color?: string;
  /** For CARE_PLAN_OPTION: grouping key from CARE_PLAN_CATEGORY (e.g. CHECKLIST). */
  categoryKey?: string;
  /** For CARE_PLAN_OPTION: when true, item can have sub-items. */
  isParent?: boolean;
  /** For CARE_PLAN_OPTION: parent item id when this row is a sub-item. */
  parentId?: string | null;
  /**
   * For CARE_PLAN_OPTION: every parent item id when this row sits under more
   * than one parent. `parentId` mirrors the first entry for older clients.
   */
  parentIds?: string[] | null;
  /** For CARE_PLAN_OPTION: when true, item must be checked before clock-out. */
  isRequired?: boolean;
  /**
   * For CARE_PLAN_OPTION: ids of other items revealed on the shift checklist
   * when this item is checked ("If checked, show").
   */
  showWhenCheckedItemIds?: string[];
  aiSummaryAvailable?: boolean;
  /** When true, DSPs see this category as a button on the shift checklist. */
  condensed?: boolean;
  /**
   * For CARE_PLAN_CATEGORY: "One Summary for Entire Section" — items are
   * checkbox-only with one section summary instead of per-item notes.
   */
  oneSummaryForSection?: boolean;
  /**
   * CARE_PLAN_CATEGORY: default "Time Required" for the category's care
   * supports items. CARE_PLAN_OPTION: the item's own value (inherited from its
   * category unless overridden). Send `null` on an item to reset it to the
   * category default.
   */
  timeRequired?: boolean | null;
  /**
   * CARE_PLAN_CATEGORY: default "Notes Required" for the category's care
   * supports items. CARE_PLAN_OPTION: the item's own value (inherited from its
   * category unless overridden). Send `null` on an item to reset it.
   */
  notesRequired?: boolean | null;
  statusOptions?: CarePlanCategoryStatusOptionMetadata[];
  eXPRESCode?: string;
  ratioLabel?: string;
  isDerived?: boolean;
  [key: string]: unknown;
};

/** Display-only subset returned by the non-admin lookup endpoint. */
export interface SystemConfigLookupItem {
  id: string;
  category: string;
  label: string;
  sortOrder: number;
  metadata?: SystemConfigMetadata | null;
}

export interface SystemConfigItem {
  id: string;
  orgId: string;
  category: string;
  label: string;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  metadata?: SystemConfigMetadata | null;
  createdAt: string;
  updatedAt: string;
}
