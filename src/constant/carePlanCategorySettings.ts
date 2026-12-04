import type { SystemConfigMetadata } from '@api/types/systemConfig.dto';

export type CarePlanCategoryStatusKey = string;

export type CarePlanCategoryStatusOption = {
  key: CarePlanCategoryStatusKey;
  label: string;
  isSystem?: boolean;
  requireComment?: boolean;
  requireTime?: boolean;
  commentHelpText?: string;
  timeHelpText?: string;
  /** When true, pending selections require explicit change before save. */
  requireChange?: boolean;
};

export type CarePlanCategorySettings = {
  key?: string;
  color?: string;
  aiSummaryAvailable?: boolean;
  condensed?: boolean;
  /**
   * "One Summary for Entire Section": items are checkbox-only and the DSP
   * writes one section summary instead of per-item notes.
   */
  oneSummaryForSection?: boolean;
  /** Default "Time Required" inherited by the category's care supports items. */
  timeRequired?: boolean;
  /** Default "Notes Required" inherited by the category's care supports items. */
  notesRequired?: boolean;
  statusOptions?: CarePlanCategoryStatusOption[];
};

const DEFAULT_CATEGORY_KEY = 'CHECKLIST';

/** Category keys are compared trimmed and upper-cased (blank = CHECKLIST). */
export function normalizeCareCategoryKey(key: string | null | undefined): string {
  const raw = (key ?? '').trim().toUpperCase();
  return raw || DEFAULT_CATEGORY_KEY;
}

/** True when `category` is one of the snapshot's one-summary categories. */
export function isOneSummaryCategory(
  oneSummaryCategories: readonly string[] | null | undefined,
  category: string | null | undefined
): boolean {
  if (!Array.isArray(oneSummaryCategories) || !oneSummaryCategories.length) {
    return false;
  }
  const key = normalizeCareCategoryKey(category);
  return oneSummaryCategories.some(
    (k) => typeof k === 'string' && normalizeCareCategoryKey(k) === key
  );
}

/** Category keys whose settings have "One Summary for Entire Section" on. */
export function oneSummaryCategoryKeys(
  categorySettingsByKey: Map<string, CarePlanCategorySettings>
): string[] {
  const keys = new Set<string>();
  for (const [key, settings] of categorySettingsByKey) {
    if (settings.oneSummaryForSection === true) {
      keys.add(normalizeCareCategoryKey(settings.key ?? key));
    }
  }
  return [...keys].sort();
}

/** Item-level requirement keys that inherit from the category defaults. */
export const CARE_PLAN_REQUIREMENT_KEYS = [
  'timeRequired',
  'notesRequired'
] as const;

export type CarePlanRequirementKey =
  (typeof CARE_PLAN_REQUIREMENT_KEYS)[number];

export type CarePlanRequirementState = {
  /** Effective value for the item. */
  value: boolean;
  /** The category default the item inherits from. */
  categoryDefault: boolean;
  /** True when the item's own value differs from its category default. */
  overridden: boolean;
};

/**
 * Category-level "Time Required" / "Notes Required" defaults; anything other
 * than `true` is `false` (matches the API's categoryRequirementDefaults).
 */
export function categoryRequirementDefaults(
  metadata?: SystemConfigMetadata | null
): Record<CarePlanRequirementKey, boolean> {
  return {
    timeRequired: metadata?.timeRequired === true,
    notesRequired: metadata?.notesRequired === true
  };
}

/**
 * Effective requirement of a care supports item (CARE_PLAN_OPTION) against its
 * category. The API copies the category default onto the item when it is
 * created, moved or reset, so an item whose value matches the default is shown
 * as inherited, and one that differs as overridden. Items without a stored
 * value (older rows) inherit.
 */
export function resolveCarePlanRequirementState(
  key: CarePlanRequirementKey,
  itemMetadata: SystemConfigMetadata | null | undefined,
  categoryMetadata: SystemConfigMetadata | null | undefined
): CarePlanRequirementState {
  const categoryDefault = categoryRequirementDefaults(categoryMetadata)[key];
  const stored = itemMetadata?.[key];
  const value = typeof stored === 'boolean' ? stored : categoryDefault;
  return { value, categoryDefault, overridden: value !== categoryDefault };
}

/** Per-item draft: `null` inherits the category default, a boolean overrides it. */
export type CarePlanRequirementDraft = Record<
  CarePlanRequirementKey,
  boolean | null
>;

export const INHERIT_CARE_PLAN_REQUIREMENTS: CarePlanRequirementDraft = {
  timeRequired: null,
  notesRequired: null
};

/** Edit-form draft for an item: values matching the category start inherited. */
export function carePlanRequirementDraftFor(
  itemMetadata: SystemConfigMetadata | null | undefined,
  categoryMetadata: SystemConfigMetadata | null | undefined
): CarePlanRequirementDraft {
  const draft = { ...INHERIT_CARE_PLAN_REQUIREMENTS };
  for (const key of CARE_PLAN_REQUIREMENT_KEYS) {
    const state = resolveCarePlanRequirementState(
      key,
      itemMetadata,
      categoryMetadata
    );
    draft[key] = state.overridden ? state.value : null;
  }
  return draft;
}

/** Effective value of a draft key given the category default. */
export function effectiveRequirement(
  draft: CarePlanRequirementDraft,
  key: CarePlanRequirementKey,
  categoryMetadata: SystemConfigMetadata | null | undefined
): boolean {
  const value = draft[key];
  return typeof value === 'boolean'
    ? value
    : categoryRequirementDefaults(categoryMetadata)[key];
}

/**
 * Metadata patch for the requirement keys. On create, inherited keys are left
 * out so the API copies the category default; on edit they are sent as
 * `null`, which the API treats as "reset to the category default".
 */
export function carePlanRequirementMetadata(
  draft: CarePlanRequirementDraft,
  mode: 'new' | 'edit'
): Partial<Record<CarePlanRequirementKey, boolean | null>> {
  const out: Partial<Record<CarePlanRequirementKey, boolean | null>> = {};
  for (const key of CARE_PLAN_REQUIREMENT_KEYS) {
    const value = draft[key];
    if (typeof value === 'boolean') out[key] = value;
    else if (mode === 'edit') out[key] = null;
  }
  return out;
}

export const DEFAULT_COMMENT_HELP_TEXT = 'Notes';
export const DEFAULT_TIME_HELP_TEXT = 'Time In/Out';

export const DEFAULT_CARE_PLAN_CATEGORY_STATUS_OPTIONS: CarePlanCategoryStatusOption[] =
  [
    {
      key: 'PENDING',
      label: 'Pending',
      isSystem: true
    },
    {
      key: 'COMPLETED',
      label: 'Completed',
      isSystem: true,
      requireComment: false,
      requireTime: false,
      commentHelpText: DEFAULT_COMMENT_HELP_TEXT,
      timeHelpText: DEFAULT_TIME_HELP_TEXT
    },
    {
      key: 'SKIPPED',
      label: 'Skipped',
      isSystem: true,
      requireComment: true,
      commentHelpText: DEFAULT_COMMENT_HELP_TEXT
    }
  ];

const SYSTEM_STATUS_KEYS = new Set(['PENDING', 'COMPLETED', 'SKIPPED']);

function slugifyStatusKey(label: string): string {
  const slug = label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 16);
  return slug || 'STATUS';
}

function normalizeStatusOption(
  raw: unknown,
  index: number
): CarePlanCategoryStatusOption | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const keyRaw =
    typeof row.key === 'string' && row.key.trim()
      ? row.key.trim().toUpperCase()
      : typeof row.label === 'string'
        ? slugifyStatusKey(row.label)
        : `STATUS_${index}`;
  const label =
    typeof row.label === 'string' && row.label.trim()
      ? row.label.trim()
      : keyRaw;
  const isSystem = SYSTEM_STATUS_KEYS.has(keyRaw) || row.isSystem === true;
  const isSkipped = keyRaw === 'SKIPPED';

  return {
    key: keyRaw,
    label,
    isSystem,
    requireComment: row.requireComment === true,
    // Skipped always stamps current time; never a configurable require-time.
    requireTime: isSkipped ? false : row.requireTime === true,
    requireChange: row.requireChange === true,
    commentHelpText:
      typeof row.commentHelpText === 'string' && row.commentHelpText.trim()
        ? row.commentHelpText.trim()
        : undefined,
    timeHelpText: isSkipped
      ? undefined
      : typeof row.timeHelpText === 'string' && row.timeHelpText.trim()
        ? row.timeHelpText.trim()
        : undefined
  };
}

export function parseCarePlanCategorySettings(
  metadata?: SystemConfigMetadata | null
): CarePlanCategorySettings {
  const base: CarePlanCategorySettings = {
    key:
      typeof metadata?.key === 'string'
        ? metadata.key.trim().toUpperCase()
        : undefined,
    color: typeof metadata?.color === 'string' ? metadata.color : undefined,
    aiSummaryAvailable: metadata?.aiSummaryAvailable === true,
    condensed: metadata?.condensed === true,
    oneSummaryForSection: metadata?.oneSummaryForSection === true,
    ...categoryRequirementDefaults(metadata)
  };

  const rawOptions = metadata?.statusOptions;
  if (!Array.isArray(rawOptions) || rawOptions.length === 0) {
    return {
      ...base,
      statusOptions: DEFAULT_CARE_PLAN_CATEGORY_STATUS_OPTIONS.map((opt) => ({
        ...opt
      }))
    };
  }

  const parsed = rawOptions
    .map((row, index) => normalizeStatusOption(row, index))
    .filter((row): row is CarePlanCategoryStatusOption => row != null);

  const mergedDefaults = DEFAULT_CARE_PLAN_CATEGORY_STATUS_OPTIONS.map(
    (defaultOpt) => {
      const match = parsed.find((row) => row.key === defaultOpt.key);
      return match ? { ...defaultOpt, ...match, isSystem: true } : defaultOpt;
    }
  );

  const custom = parsed.filter((row) => !SYSTEM_STATUS_KEYS.has(row.key));

  return {
    ...base,
    statusOptions: [...mergedDefaults, ...custom]
  };
}

export function buildCarePlanCategoryMetadata(
  existing: SystemConfigMetadata | null | undefined,
  patch: {
    color?: string;
    aiSummaryAvailable?: boolean;
    condensed?: boolean;
    oneSummaryForSection?: boolean;
    timeRequired?: boolean;
    notesRequired?: boolean;
    statusOptions?: CarePlanCategoryStatusOption[];
  }
): SystemConfigMetadata {
  const existingDefaults = categoryRequirementDefaults(existing);
  return {
    ...(existing ?? {}),
    ...(patch.color ? { color: patch.color } : {}),
    aiSummaryAvailable: patch.aiSummaryAvailable ?? false,
    condensed: patch.condensed === true,
    oneSummaryForSection: patch.oneSummaryForSection === true,
    timeRequired: patch.timeRequired ?? existingDefaults.timeRequired,
    notesRequired: patch.notesRequired ?? existingDefaults.notesRequired,
    statusOptions: (patch.statusOptions ?? []).map((opt) => {
      const isSkipped = opt.key === 'SKIPPED';
      return {
        key: opt.key,
        label: opt.label,
        isSystem: opt.isSystem ?? SYSTEM_STATUS_KEYS.has(opt.key),
        requireComment: opt.requireComment ?? false,
        requireTime: isSkipped ? false : (opt.requireTime ?? false),
        requireChange: opt.requireChange ?? false,
        ...(opt.commentHelpText?.trim()
          ? { commentHelpText: opt.commentHelpText.trim() }
          : {}),
        ...(!isSkipped && opt.timeHelpText?.trim()
          ? { timeHelpText: opt.timeHelpText.trim() }
          : {})
      };
    })
  };
}

export function createCustomStatusOption(
  label: string,
  existing: CarePlanCategoryStatusOption[]
): CarePlanCategoryStatusOption | null {
  const trimmed = label.trim();
  if (!trimmed) return null;

  let key = slugifyStatusKey(trimmed);
  let suffix = 1;
  while (existing.some((row) => row.key === key)) {
    const base = key.slice(0, Math.max(1, 14 - String(suffix).length));
    key = `${base}_${suffix}`;
    suffix += 1;
  }

  if (SYSTEM_STATUS_KEYS.has(key)) return null;

  return {
    key,
    label: trimmed,
    requireComment: false,
    requireTime: false,
    commentHelpText: DEFAULT_COMMENT_HELP_TEXT,
    timeHelpText: DEFAULT_TIME_HELP_TEXT
  };
}

export type ResolvedCarePlanItemRequirements = {
  commentRequired: boolean;
  timeRequired: boolean;
  commentHelpText: string;
  timeHelpText: string;
  aiSummaryAvailable: boolean;
};

export function resolveStatusOptionForItem(
  categoryKey: string | undefined,
  statusKey: string | undefined,
  categorySettingsByKey: Map<string, CarePlanCategorySettings>
): CarePlanCategoryStatusOption | undefined {
  const normalizedCategory = (categoryKey ?? 'CHECKLIST').toUpperCase();
  const normalizedStatus = (statusKey ?? 'PENDING').toUpperCase();
  const settings = categorySettingsByKey.get(normalizedCategory);
  const options =
    settings?.statusOptions ?? DEFAULT_CARE_PLAN_CATEGORY_STATUS_OPTIONS;
  return options.find((opt) => opt.key === normalizedStatus);
}

export function resolveCarePlanItemRequirements(
  item: {
    category?: string;
    status?: string;
    commentRequired?: boolean;
    timeRequired?: boolean;
    commentHelpText?: string | null;
    timeHelpText?: string | null;
  },
  categorySettingsByKey: Map<string, CarePlanCategorySettings>
): ResolvedCarePlanItemRequirements {
  const categoryKey = (item.category ?? 'CHECKLIST').toUpperCase();
  const settings = categorySettingsByKey.get(categoryKey);
  const statusOpt = resolveStatusOptionForItem(
    categoryKey,
    item.status ?? 'PENDING',
    categorySettingsByKey
  );

  const categoryComment = statusOpt?.requireComment ?? false;
  const categoryTime = statusOpt?.requireTime ?? false;

  return {
    commentRequired: Boolean(item.commentRequired) || categoryComment,
    timeRequired: Boolean(item.timeRequired) || categoryTime,
    commentHelpText:
      (typeof item.commentHelpText === 'string' &&
        item.commentHelpText.trim()) ||
      statusOpt?.commentHelpText?.trim() ||
      DEFAULT_COMMENT_HELP_TEXT,
    timeHelpText:
      (typeof item.timeHelpText === 'string' && item.timeHelpText.trim()) ||
      statusOpt?.timeHelpText?.trim() ||
      DEFAULT_TIME_HELP_TEXT,
    aiSummaryAvailable: settings?.aiSummaryAvailable ?? false
  };
}

export function buildCategorySettingsMap(
  rows: Array<{ metadata?: SystemConfigMetadata | null }> | undefined
): Map<string, CarePlanCategorySettings> {
  const map = new Map<string, CarePlanCategorySettings>();
  for (const row of rows ?? []) {
    const parsed = parseCarePlanCategorySettings(row.metadata);
    if (parsed.key) {
      map.set(parsed.key, parsed);
    }
  }
  return map;
}
