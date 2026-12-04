import { useMemo, useState } from 'react';

import {
  useCreateSystemConfig,
  useDeleteSystemConfig,
  useGetSystemConfigByCategory,
  useUpdateSystemConfig
} from '@api/systemConfig';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import {
  CARE_PLAN_REQUIREMENT_KEYS,
  type CarePlanRequirementDraft,
  INHERIT_CARE_PLAN_REQUIREMENTS,
  carePlanRequirementDraftFor,
  carePlanRequirementMetadata,
  categoryRequirementDefaults,
  resolveCarePlanRequirementState
} from '@constant/carePlanCategorySettings';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import { CLIENT_OTHER_CHECKLIST_CATEGORY } from '@features/Caregiver/NewShift/utils/carePlanLabelUtils';
import {
  linkAncestorIds,
  showWhenCheckedIdsOf
} from '@features/Caregiver/NewShift/utils/carePlanLinkage';
import { optionParentIds as catalogOptionParentIds } from '@features/admin/Clients/utils/carePlanAssignable';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';

const OPTION_CATEGORY = SYSTEM_CONFIG_CATEGORY.CARE_PLAN_OPTION;
const GROUP_CATEGORY = SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY;
const DEFAULT_CATEGORY_KEY = 'CHECKLIST';
const DEFAULT_CATEGORY_COLOR = '#DCFCE7';
/** Matches the backend limit: item > sub-item > sub-sub-item. */
const MAX_DEPTH = 3;
/** Item, category, parent, required, time/notes required, actions. */
const TABLE_COLUMN_COUNT = 7;

type CategoryOption = { label: string; value: string; color: string };

function optionCategoryKey(item: SystemConfigItem): string {
  const raw = String(item.metadata?.categoryKey ?? '')
    .trim()
    .toUpperCase();
  return raw || DEFAULT_CATEGORY_KEY;
}

function optionIsParent(item: SystemConfigItem): boolean {
  return item.metadata?.isParent === true;
}

function optionParentIds(item: SystemConfigItem): string[] {
  return catalogOptionParentIds(item);
}

function optionIsRequired(item: SystemConfigItem): boolean {
  return item.metadata?.isRequired === true;
}

type LinkOption = { label: string; value: string };

function categoryKeyOf(item: SystemConfigItem): string {
  return (
    String(item.metadata?.key || item.label)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || DEFAULT_CATEGORY_KEY
  );
}

function toCategoryOptions(
  items: SystemConfigItem[] | undefined
): CategoryOption[] {
  if (!items?.length) {
    return [
      {
        label: 'Checklist',
        value: DEFAULT_CATEGORY_KEY,
        color: DEFAULT_CATEGORY_COLOR
      }
    ];
  }
  return items
    .map((item) => ({
      label: item.label,
      value:
        String(item.metadata?.key || item.label)
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '') || DEFAULT_CATEGORY_KEY,
      color: String(item.metadata?.color || '#E5E7EB')
    }))
    .filter((opt) => opt.value !== CLIENT_OTHER_CHECKLIST_CATEGORY);
}

// A mid-level item such as "Dressing" is both a sub-item and a parent, so the
// two flags are independent. An item may sit under several parents: they are
// sent as `parentIds`, and `parentId` mirrors the first one for older readers.
function buildOptionMetadata(
  categoryKey: string,
  isParent: boolean,
  parentIds: string[],
  isRequired: boolean
) {
  const ids = [...new Set(parentIds.map((id) => id.trim()).filter(Boolean))];
  return {
    categoryKey,
    isParent,
    parentId: ids[0] ?? null,
    parentIds: ids,
    isRequired
  };
}

/** 1-based nesting level of every item (deepest path when it has several parents). */
function buildDepthMap(items: SystemConfigItem[]): Map<string, number> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const depths = new Map<string, number>();

  const depthOf = (item: SystemConfigItem, seen: Set<string>): number => {
    const cached = depths.get(item.id);
    if (cached) return cached;
    let depth = 1;
    for (const parentId of optionParentIds(item)) {
      const parent = byId.get(parentId);
      if (!parent || seen.has(parent.id)) continue;
      depth = Math.max(
        depth,
        depthOf(parent, new Set([...seen, parent.id])) + 1
      );
    }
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
    for (const parentId of optionParentIds(item)) {
      const bucket = childrenByParent.get(parentId) ?? [];
      bucket.push(item);
      childrenByParent.set(parentId, bucket);
    }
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

function sortCarePlanOptions(items: SystemConfigItem[]): SystemConfigItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const childrenByParent = new Map<string, SystemConfigItem[]>();

  for (const item of items) {
    // Self-references and dangling parents are treated as top-level. An item
    // with several parents is listed once, under the first one reached.
    for (const parentId of optionParentIds(item)) {
      if (!byId.has(parentId)) continue;
      const bucket = childrenByParent.get(parentId) ?? [];
      bucket.push(item);
      childrenByParent.set(parentId, bucket);
    }
  }

  const isTopLevel = (item: SystemConfigItem) =>
    !optionParentIds(item).some((parentId) => byId.has(parentId));

  const ordered: SystemConfigItem[] = [];
  const seen = new Set<string>();

  const appendWithChildren = (item: SystemConfigItem) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    ordered.push(item);
    for (const child of childrenByParent.get(item.id) ?? []) {
      appendWithChildren(child);
    }
  };

  for (const item of items) {
    if (isTopLevel(item)) appendWithChildren(item);
  }
  for (const item of items) {
    if (!seen.has(item.id)) ordered.push(item);
  }

  return ordered;
}

const CarePlanOptionsTab = ({
  description,
  inputPlaceholder
}: {
  description: string;
  inputPlaceholder: string;
}) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: itemsRaw, isLoading } =
    useGetSystemConfigByCategory(OPTION_CATEGORY);
  const { data: categoryItemsRaw } =
    useGetSystemConfigByCategory(GROUP_CATEGORY);
  const { mutate: createItem, isPending: isCreating } = useCreateSystemConfig();
  const { mutate: updateItem, isPending: isUpdating } =
    useUpdateSystemConfig(OPTION_CATEGORY);
  const { mutate: deleteItem } = useDeleteSystemConfig(OPTION_CATEGORY);

  const items = Array.isArray(itemsRaw) ? (itemsRaw as SystemConfigItem[]) : [];
  const sortedItems = useMemo(() => sortCarePlanOptions(items), [items]);
  const categoryOptions = useMemo(
    () => toCategoryOptions(categoryItemsRaw as SystemConfigItem[] | undefined),
    [categoryItemsRaw]
  );
  const categoryByKey = useMemo(() => {
    const map = new Map<string, CategoryOption>();
    for (const opt of categoryOptions) map.set(opt.value, opt);
    return map;
  }, [categoryOptions]);
  const categoryMetadataByKey = useMemo(() => {
    const map = new Map<string, SystemConfigItem['metadata']>();
    for (const item of (categoryItemsRaw as SystemConfigItem[] | undefined) ??
      []) {
      map.set(categoryKeyOf(item), item.metadata);
    }
    return map;
  }, [categoryItemsRaw]);
  const depthById = useMemo(() => buildDepthMap(items), [items]);
  const itemById = useMemo(() => {
    const map = new Map<string, SystemConfigItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);
  const childCountByParent = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      for (const parentId of optionParentIds(item)) {
        map.set(parentId, (map.get(parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [items]);

  const [newLabel, setNewLabel] = useState('');
  const [newCategoryKey, setNewCategoryKey] = useState(DEFAULT_CATEGORY_KEY);
  const [newIsParent, setNewIsParent] = useState(false);
  const [newParentIds, setNewParentIds] = useState<string[]>([]);
  const [newIsRequired, setNewIsRequired] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCategoryKey, setEditCategoryKey] = useState(DEFAULT_CATEGORY_KEY);
  const [editIsParent, setEditIsParent] = useState(false);
  const [editParentIds, setEditParentIds] = useState<string[]>([]);
  const [editIsRequired, setEditIsRequired] = useState(false);
  const [newShowIds, setNewShowIds] = useState<string[]>([]);
  const [editShowIds, setEditShowIds] = useState<string[]>([]);
  const [newRequirements, setNewRequirements] =
    useState<CarePlanRequirementDraft>(INHERIT_CARE_PLAN_REQUIREMENTS);
  const [editRequirements, setEditRequirements] =
    useState<CarePlanRequirementDraft>(INHERIT_CARE_PLAN_REQUIREMENTS);
  const [error, setError] = useState<string | null>(null);

  // "If checked, show": any other item can be revealed, except ones that
  // already (directly or indirectly) reveal this item, which would loop.
  const linkOptionsFor = (excludeId?: string): LinkOption[] => {
    const blocked = excludeId
      ? linkAncestorIds(excludeId, items)
      : new Set<string>();
    return sortedItems
      .filter((item) => !blocked.has(item.id))
      .map((item) => {
        const depth = depthById.get(item.id) ?? 1;
        return {
          label:
            depth > 1 ? `${'— '.repeat(depth - 1)}${item.label}` : item.label,
          value: item.id
        };
      });
  };

  const newLinkOptions = useMemo(
    () => linkOptionsFor(),
    [sortedItems, depthById, items]
  );
  const editLinkOptions = useMemo(
    () => (editingId ? linkOptionsFor(editingId) : []),
    [sortedItems, depthById, items, editingId]
  );

  const selectedNewCategory =
    categoryOptions.find((opt) => opt.value === newCategoryKey) ??
    categoryOptions[0] ??
    null;
  const selectedEditCategory =
    categoryOptions.find((opt) => opt.value === editCategoryKey) ??
    categoryOptions[0] ??
    null;

  // Only items that can still take a level below them qualify, and an item can
  // never move under itself or its own sub-items.
  const parentOptionsForCategory = (
    categoryKey: string,
    excludeId?: string
  ) => {
    const blocked = excludeId
      ? collectDescendantIds(items, excludeId)
      : new Set<string>();
    return sortedItems
      .filter((item) => {
        if (optionCategoryKey(item) !== categoryKey) return false;
        if (!optionIsParent(item)) return false;
        if (item.id === excludeId || blocked.has(item.id)) return false;
        return (depthById.get(item.id) ?? 1) < MAX_DEPTH;
      })
      .map((item) => {
        const depth = depthById.get(item.id) ?? 1;
        return {
          label:
            depth > 1 ? `${'— '.repeat(depth - 1)}${item.label}` : item.label,
          value: item.id
        };
      });
  };

  const newParentOptions = useMemo(
    () => parentOptionsForCategory(newCategoryKey),
    [sortedItems, depthById, newCategoryKey]
  );
  const editParentOptions = useMemo(
    () =>
      editingId ? parentOptionsForCategory(editCategoryKey, editingId) : [],
    [sortedItems, depthById, editCategoryKey, editingId]
  );

  const selectedNewParents = newParentOptions.filter((opt) =>
    newParentIds.includes(opt.value)
  );
  const selectedEditParents = editParentOptions.filter((opt) =>
    editParentIds.includes(opt.value)
  );

  // Exact match: the backend allows sibling labels differing only by case
  // (e.g. a "Mental health" sub-item under the "Mental Health" parent).
  const hasDuplicateLabel = (
    label: string,
    categoryKey: string,
    excludeId?: string
  ) =>
    items.some(
      (item) =>
        item.id !== excludeId &&
        optionCategoryKey(item) === categoryKey &&
        item.label === label
    );

  const handleAdd = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setError(t('configList.errors.fieldRequired'));
      return;
    }
    const categoryKey = selectedNewCategory?.value ?? DEFAULT_CATEGORY_KEY;
    if (hasDuplicateLabel(trimmed, categoryKey)) {
      setError(t('configList.errors.alreadyExists', { label: trimmed }));
      return;
    }
    setError(null);
    createItem(
      {
        category: OPTION_CATEGORY,
        label: trimmed,
        metadata: {
          ...buildOptionMetadata(
            categoryKey,
            newIsParent,
            newParentIds,
            newIsRequired
          ),
          ...carePlanRequirementMetadata(newRequirements, 'new')
        },
        showWhenCheckedItemIds: newShowIds
      },
      {
        onSuccess: () => {
          setNewLabel('');
          setNewCategoryKey(DEFAULT_CATEGORY_KEY);
          setNewIsParent(false);
          setNewParentIds([]);
          setNewIsRequired(false);
          setNewShowIds([]);
          setNewRequirements(INHERIT_CARE_PLAN_REQUIREMENTS);
        },
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message ||
              t('carePlanOptions.errors.addFailed')
            : t('carePlanOptions.errors.addFailed');
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const startEdit = (item: SystemConfigItem) => {
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditCategoryKey(optionCategoryKey(item));
    setEditIsParent(optionIsParent(item));
    setEditParentIds(optionParentIds(item));
    setEditIsRequired(optionIsRequired(item));
    setEditShowIds(showWhenCheckedIdsOf(item));
    setEditRequirements(
      carePlanRequirementDraftFor(
        item.metadata,
        categoryMetadataByKey.get(optionCategoryKey(item))
      )
    );
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditLabel('');
    setEditCategoryKey(DEFAULT_CATEGORY_KEY);
    setEditIsParent(false);
    setEditParentIds([]);
    setEditIsRequired(false);
    setEditShowIds([]);
    setEditRequirements(INHERIT_CARE_PLAN_REQUIREMENTS);
  };

  const saveEdit = (item: SystemConfigItem) => {
    const trimmed = editLabel.trim();
    if (!trimmed) {
      setError(t('configList.errors.fieldRequired'));
      return;
    }
    const categoryKey = selectedEditCategory?.value ?? DEFAULT_CATEGORY_KEY;
    if (hasDuplicateLabel(trimmed, categoryKey, item.id)) {
      setError(t('configList.errors.alreadyExists', { label: trimmed }));
      return;
    }
    setError(null);
    updateItem(
      {
        id: item.id,
        data: {
          label: trimmed,
          metadata: {
            ...buildOptionMetadata(
              categoryKey,
              editIsParent,
              editParentIds,
              editIsRequired
            ),
            ...carePlanRequirementMetadata(editRequirements, 'edit')
          },
          showWhenCheckedItemIds: editShowIds.filter((id) =>
            editLinkOptions.some((opt) => opt.value === id)
          )
        }
      },
      {
        onSuccess: () => cancelEdit(),
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message ||
              t('carePlanOptions.errors.updateFailed')
            : t('carePlanOptions.errors.updateFailed');
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteItem(id, {
      onError: (err) => {
        const message = isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message || t('configList.errors.removeFailed')
          : t('configList.errors.removeFailed');
        showCustomToast(message, 'ERROR');
      }
    });
  };

  const renderRequirementFields = (mode: 'new' | 'edit') => {
    const draft = mode === 'new' ? newRequirements : editRequirements;
    const setDraft = mode === 'new' ? setNewRequirements : setEditRequirements;
    const categoryKey =
      (mode === 'new' ? selectedNewCategory : selectedEditCategory)?.value ??
      DEFAULT_CATEGORY_KEY;
    const defaults = categoryRequirementDefaults(
      categoryMetadataByKey.get(categoryKey)
    );
    return (
      <div className="sm:col-span-2 lg:col-span-12">
        <div className="flex flex-wrap gap-3">
          {CARE_PLAN_REQUIREMENT_KEYS.map((key) => {
            const override = draft[key];
            const overridden = typeof override === 'boolean';
            const value = overridden ? override : defaults[key];
            return (
              <div
                key={key}
                className="flex min-h-50px items-center gap-2 rounded-14px border border-border bg-card px-3 text-xs font-medium text-foreground"
              >
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                    checked={value}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        // Matching the category default means inheriting it.
                        [key]: checked === defaults[key] ? null : checked
                      }));
                    }}
                  />
                  <span className="leading-tight">
                    {t(`carePlanOptions.requirements.${key}`)}
                  </span>
                </label>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    overridden
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {overridden
                    ? t('carePlanOptions.requirements.overridden')
                    : t('carePlanOptions.requirements.inherited')}
                </span>
                {overridden ? (
                  <button
                    type="button"
                    className="text-[11px] font-medium text-primary hover:underline"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, [key]: null }))
                    }
                  >
                    {t('carePlanOptions.requirements.reset')}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('carePlanOptions.requirements.hint')}
        </p>
      </div>
    );
  };

  const renderHierarchyFields = (
    mode: 'new' | 'edit',
    isParent: boolean,
    isRequired: boolean,
    parentOptions: Array<{ label: string; value: string }>,
    selectedParents: Array<{ label: string; value: string }>,
    onIsParentChange: (checked: boolean) => void,
    onIsRequiredChange: (checked: boolean) => void,
    onParentsChange: (ids: string[]) => void,
    onCategoryChange: (key: string) => void,
    categorySelectValue: CategoryOption | null
  ) => (
    <>
      <div className="lg:col-span-3">
        <InputField
          type="text"
          label={t('carePlanOptions.nameField')}
          placeholder={mode === 'new' ? inputPlaceholder : undefined}
          value={mode === 'new' ? newLabel : editLabel}
          onChange={(e) => {
            if (mode === 'new') {
              setNewLabel(e.target.value);
            } else {
              setEditLabel(e.target.value);
            }
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (mode === 'new' && e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          parentClassName="!gap-1"
          isRequired
        />
      </div>
      <div className="lg:col-span-3">
        <Select
          label={t('carePlanOptions.categoryField')}
          placeholder={t('carePlanOptions.categoryPlaceholder')}
          isSearchable={false}
          options={categoryOptions}
          value={categorySelectValue}
          onChange={(val) => {
            const option = val as OptionTypeGlobal | null;
            if (option?.value) {
              onCategoryChange(option.value);
              onParentsChange([]);
            }
            if (error) setError(null);
          }}
          parentClassName="w-full"
          isRequired
        />
      </div>
      <div className="lg:col-span-2">
        <label className="flex min-h-50px cursor-pointer items-center gap-2 rounded-14px border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary">
          <input
            type="checkbox"
            className="h-4 w-4 shrink-0 rounded border-border accent-primary"
            checked={isParent}
            onChange={(e) => onIsParentChange(e.target.checked)}
          />
          <span className="leading-tight">
            {t('carePlanOptions.isParentField')}
          </span>
        </label>
      </div>
      <div className="lg:col-span-2">
        <label className="flex min-h-50px cursor-pointer items-center gap-2 rounded-14px border border-red-300 bg-red-50 px-3 text-xs font-medium text-red-700 transition-colors hover:border-red-500 dark:border-red-700 dark:bg-red-950/30 dark:text-red-400">
          <input
            type="checkbox"
            className="h-4 w-4 shrink-0 rounded border-red-300 accent-red-600"
            checked={isRequired}
            onChange={(e) => onIsRequiredChange(e.target.checked)}
          />
          <span className="leading-tight">
            {t('carePlanOptions.isRequiredField')}
          </span>
        </label>
      </div>
      <div className="lg:col-span-2">
        <Select
          isMulti
          label={t('carePlanOptions.parentItemField')}
          placeholder={t('carePlanOptions.noParentOption')}
          isSearchable
          isDisabled={parentOptions.length === 0}
          options={parentOptions}
          value={selectedParents}
          onChange={(val) => {
            const values = (val as OptionTypeGlobal[] | null) ?? [];
            onParentsChange(values.map((option) => String(option.value)));
          }}
          closeMenuOnSelect={false}
          parentClassName="w-full"
        />
      </div>
      <div className="sm:col-span-2 lg:col-span-12">
        <Select
          label={t('carePlanOptions.showWhenCheckedField')}
          placeholder={t('carePlanOptions.showWhenCheckedPlaceholder')}
          isMulti
          isClearable
          options={mode === 'new' ? newLinkOptions : editLinkOptions}
          value={(mode === 'new' ? newLinkOptions : editLinkOptions).filter(
            (opt) => (mode === 'new' ? newShowIds : editShowIds).includes(opt.value)
          )}
          onChange={(val) => {
            const selected = Array.isArray(val)
              ? (val as LinkOption[]).map((opt) => String(opt.value))
              : [];
            if (mode === 'new') {
              setNewShowIds(selected);
            } else {
              setEditShowIds(selected);
            }
          }}
          parentClassName="w-full"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {t('carePlanOptions.showWhenCheckedHint')}
        </p>
      </div>
      {renderRequirementFields(mode)}
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>

      {perm.canCreate && (
        <div className="rounded-10px border border-border bg-muted/30 p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            {t('carePlanOptions.addHeading')}
          </h3>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {renderHierarchyFields(
              'new',
              newIsParent,
              newIsRequired,
              newParentOptions,
              selectedNewParents,
              setNewIsParent,
              setNewIsRequired,
              setNewParentIds,
              setNewCategoryKey,
              selectedNewCategory
            )}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p
              className={`text-sm ${error ? 'text-red-500' : 'text-muted-foreground'}`}
            >
              {error || t('carePlanOptions.addHint')}
            </p>
            <Button
              type="button"
              variant="filled"
              title={t('common:buttons.add')}
              icon={
                <Icon name="plus" className="icon-wrapper h-4 w-4 text-white" />
              }
              isIconFirst
              onClick={handleAdd}
              isDisabled={isCreating}
              className="rounded-10px! gap-1.5! whitespace-nowrap"
            />
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('configList.loading')}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-10px border border-border bg-card">
          <table className="w-full min-w-[960px] border-collapse">
            <thead className="sticky top-0 z-10 bg-muted border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground">
                  {t('carePlanOptions.columns.itemName')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground">
                  {t('carePlanOptions.columns.category')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground">
                  {t('carePlanOptions.columns.parentItem')}
                </th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-muted-foreground">
                  {t('carePlanOptions.columns.required')}
                </th>
                {CARE_PLAN_REQUIREMENT_KEYS.map((key) => (
                  <th
                    key={key}
                    className="px-4 py-3 text-center text-sm font-semibold text-muted-foreground"
                  >
                    {t(`carePlanOptions.columns.${key}`)}
                  </th>
                ))}
                <th className="w-24 px-4 py-3 text-right text-sm font-semibold text-muted-foreground">
                  {t('carePlanOptions.columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={TABLE_COLUMN_COUNT}
                    className="px-4 py-8 text-center text-sm text-muted-foreground"
                  >
                    {t('carePlanOptions.emptyList')}
                  </td>
                </tr>
              ) : null}
              {sortedItems.map((item) => {
                const isEditing = editingId === item.id;
                const linked = categoryByKey.get(optionCategoryKey(item));
                const color = linked?.color ?? DEFAULT_CATEGORY_COLOR;
                const categoryLabel =
                  linked?.label ?? t('carePlanOptions.unassignedCategory');
                const parentLabels = optionParentIds(item)
                  .map((parentId) => itemById.get(parentId)?.label)
                  .filter((label): label is string => Boolean(label));
                const depth = depthById.get(item.id) ?? 1;
                const isParentRow = optionIsParent(item);
                const childCount = childCountByParent.get(item.id) ?? 0;
                const linkedLabels = showWhenCheckedIdsOf(item)
                  .map((id) => itemById.get(id)?.label)
                  .filter((label): label is string => Boolean(label));

                return (
                  <tr
                    key={item.id}
                    className="align-top hover:bg-muted/20 transition-colors"
                  >
                    {isEditing ? (
                      <td colSpan={TABLE_COLUMN_COUNT} className="bg-muted/30 px-4 py-3">
                        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
                          {renderHierarchyFields(
                            'edit',
                            editIsParent,
                            editIsRequired,
                            editParentOptions,
                            selectedEditParents,
                            setEditIsParent,
                            setEditIsRequired,
                            setEditParentIds,
                            setEditCategoryKey,
                            selectedEditCategory
                          )}
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm text-red-500">{error || ''}</p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="!px-4 !py-2 text-xs"
                              onClick={cancelEdit}
                              title={t('common:cancel', {
                                defaultValue: 'Cancel'
                              })}
                            />
                            <Button
                              type="button"
                              variant="filled"
                              className="!px-4 !py-2 text-xs"
                              isDisabled={!perm.canEdit || isUpdating}
                              onClick={() => saveEdit(item)}
                              title={t('common:save', { defaultValue: 'Save' })}
                            />
                          </div>
                        </div>
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-3">
                          <div
                            className="flex min-w-0 items-center gap-2"
                            style={{ paddingLeft: (depth - 1) * 20 }}
                          >
                            {depth > 1 ? (
                              <span
                                aria-hidden
                                className="h-3 w-3 shrink-0 rounded-bl-[4px] border-b border-l border-border"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <div className="flex min-w-0 items-center gap-2">
                                <p
                                  className={`truncate text-sm text-foreground ${
                                    isParentRow
                                      ? 'font-semibold'
                                      : 'font-medium'
                                  }`}
                                >
                                  {item.label}
                                </p>
                                {isParentRow ? (
                                  <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                                    {t('carePlanOptions.parentBadge')}
                                  </span>
                                ) : null}
                                {childCount > 0 ? (
                                  <span className="shrink-0 text-[10px] text-muted-foreground">
                                    {t('carePlanOptions.subItemCount', {
                                      count: childCount
                                    })}
                                  </span>
                                ) : null}
                              </div>
                              {linkedLabels.length > 0 ? (
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                  {t('carePlanOptions.showWhenCheckedSummary', {
                                    items: linkedLabels.join(', ')
                                  })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-4 w-4 shrink-0 rounded border border-border"
                              style={{ backgroundColor: color }}
                              aria-hidden
                            />
                            <span className="truncate text-sm text-foreground">
                              {categoryLabel}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {parentLabels.length > 0
                            ? parentLabels.join(', ')
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {optionIsRequired(item) ? (
                            <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-400">
                              {t('carePlanOptions.requiredBadge')}
                            </span>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </td>
                        {CARE_PLAN_REQUIREMENT_KEYS.map((key) => {
                          const state = resolveCarePlanRequirementState(
                            key,
                            item.metadata,
                            categoryMetadataByKey.get(optionCategoryKey(item))
                          );
                          return (
                            <td
                              key={key}
                              className="px-4 py-3 text-center"
                              data-testid={`requirement-${key}-${item.id}`}
                            >
                              <div className="flex flex-col items-center gap-0.5">
                                <span
                                  className={`text-sm ${
                                    state.value
                                      ? 'font-semibold text-foreground'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  {state.value
                                    ? t('carePlanOptions.requirements.yes')
                                    : t('carePlanOptions.requirements.no')}
                                </span>
                                <span
                                  className={`text-[10px] ${
                                    state.overridden
                                      ? 'font-medium text-amber-700 dark:text-amber-300'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  {state.overridden
                                    ? t('carePlanOptions.requirements.overridden')
                                    : t('carePlanOptions.requirements.inherited')}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {perm.canEdit && (
                              <button
                                type="button"
                                className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                onClick={() => startEdit(item)}
                                aria-label={t('carePlanOptions.editTooltip', {
                                  label: item.label
                                })}
                              >
                                <Icon name="edit" className="h-4 w-4" />
                              </button>
                            )}
                            {!item.isSystem && perm.canDelete && (
                              <Button
                                variant="none"
                                onClick={() => handleDelete(item.id)}
                                className="p-1! rounded-md! bg-transparent hover:bg-red-500/10 transition-colors"
                                tooltip={t('configList.removeTooltip', {
                                  label: item.label
                                })}
                              >
                                <Icon
                                  name="close"
                                  className="icon-wrapper h-4 w-4 text-red-400 hover:text-red-600 dark:text-red-400"
                                />
                              </Button>
                            )}
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CarePlanOptionsTab;
