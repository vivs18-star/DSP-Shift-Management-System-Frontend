import { useEffect, useMemo, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { optionParentIds } from './utils/carePlanAssignable';

import type { SystemConfigItem } from '@api/types/systemConfig.dto';

const DEFAULT_CATEGORY_KEY = 'CHECKLIST';
/** Matches the backend nesting limit: item > sub-item > sub-sub-item. */
const MAX_DEPTH = 3;
const CUSTOM_GROUP_KEY = '__CUSTOM__';

export type CarePlanPickerSelection = {
  label: string;
  systemConfigId?: string;
  categoryKey?: string;
};

type PickerNode = {
  key: string;
  label: string;
  depth: number;
  isParent: boolean;
  isCustom: boolean;
  systemConfigId?: string;
  categoryKey: string;
  children: PickerNode[];
};

type PickerGroup = {
  key: string;
  label: string;
  color?: string;
  nodes: PickerNode[];
};

interface CarePlanItemPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  systemItems: SystemConfigItem[];
  categoryItems: SystemConfigItem[];
  customOptions: string[];
  /** Lowercased labels already on the client, so they render as added. */
  addedLabelKeys: string[];
  onConfirm: (selections: CarePlanPickerSelection[]) => void;
  onDeleteCustomOption: (label: string) => void;
}

const categoryKeyOf = (item: SystemConfigItem) =>
  String(item.metadata?.categoryKey ?? DEFAULT_CATEGORY_KEY)
    .trim()
    .toUpperCase() || DEFAULT_CATEGORY_KEY;

function countNodes(nodes: PickerNode[]): number {
  return nodes.reduce(
    (total, node) => total + 1 + countNodes(node.children),
    0
  );
}

function collectExpandableKeys(nodes: PickerNode[]): string[] {
  const keys: string[] = [];
  for (const node of nodes) {
    if (node.children.length === 0) continue;
    keys.push(node.key);
    keys.push(...collectExpandableKeys(node.children));
  }
  return keys;
}

function countSelectedDescendants(
  node: PickerNode,
  selected: Set<string>
): number {
  return node.children.reduce(
    (total, child) =>
      total +
      (selected.has(child.key) ? 1 : 0) +
      countSelectedDescendants(child, selected),
    0
  );
}

/** Keeps a node when it matches, or when any descendant does. */
function filterNodes(nodes: PickerNode[], query: string): PickerNode[] {
  const kept: PickerNode[] = [];
  for (const node of nodes) {
    const matches = node.label.toLowerCase().includes(query);
    // A matching parent keeps its whole subtree so sub-items stay reachable.
    const children = matches
      ? node.children
      : filterNodes(node.children, query);
    if (matches || children.length > 0) {
      kept.push({ ...node, children });
    }
  }
  return kept;
}

const CarePlanItemPickerModal = ({
  isOpen,
  onClose,
  systemItems,
  categoryItems,
  customOptions,
  addedLabelKeys,
  onConfirm,
  onDeleteCustomOption
}: CarePlanItemPickerModalProps) => {
  const { t } = useTranslation(['clients', 'common']);
  const [query, setQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [newLabels, setNewLabels] = useState<string[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedKeys([]);
    setNewLabels([]);
    setExpandedKeys([]);
  }, [isOpen]);

  const addedKeys = useMemo(() => new Set(addedLabelKeys), [addedLabelKeys]);

  const groups = useMemo<PickerGroup[]>(() => {
    const byId = new Map(systemItems.map((item) => [item.id, item]));
    const childrenByParent = new Map<string, SystemConfigItem[]>();
    for (const item of systemItems) {
      // An item with several parents is listed under each of them; its key is
      // still its own id, so selecting it in one place selects it everywhere.
      for (const parentId of optionParentIds(item)) {
        if (!byId.has(parentId)) continue;
        const bucket = childrenByParent.get(parentId) ?? [];
        bucket.push(item);
        childrenByParent.set(parentId, bucket);
      }
    }

    const isRoot = (item: SystemConfigItem) =>
      !optionParentIds(item).some((parentId) => byId.has(parentId));

    const buildNode = (item: SystemConfigItem, depth: number): PickerNode => ({
      key: item.id,
      label: item.label,
      depth,
      isParent: item.metadata?.isParent === true,
      isCustom: false,
      systemConfigId: item.id,
      categoryKey: categoryKeyOf(item),
      children:
        depth >= MAX_DEPTH
          ? []
          : (childrenByParent.get(item.id) ?? []).map((child) =>
              buildNode(child, depth + 1)
            )
    });

    const built: PickerGroup[] = [];
    for (const category of categoryItems) {
      const key = String(category.metadata?.key ?? '')
        .trim()
        .toUpperCase();
      if (!key) continue;
      const roots = systemItems.filter(
        (item) => categoryKeyOf(item) === key && isRoot(item)
      );
      if (roots.length === 0) continue;
      built.push({
        key,
        label: category.label,
        color:
          typeof category.metadata?.color === 'string'
            ? category.metadata.color
            : undefined,
        nodes: roots.map((root) => buildNode(root, 1))
      });
    }

    const customs = customOptions.filter(
      (option) =>
        !systemItems.some(
          (item) => item.label.toLowerCase() === option.toLowerCase()
        )
    );
    if (customs.length > 0) {
      built.push({
        key: CUSTOM_GROUP_KEY,
        label: t('form.customCarePlanOptions'),
        nodes: customs.map((option) => ({
          key: `custom:${option.toLowerCase()}`,
          label: option,
          depth: 1,
          isParent: false,
          isCustom: true,
          categoryKey: DEFAULT_CATEGORY_KEY,
          children: []
        }))
      });
    }

    return built;
  }, [systemItems, categoryItems, customOptions, t]);

  const nodeByKey = useMemo(() => {
    const map = new Map<string, PickerNode>();
    const walk = (nodes: PickerNode[]) => {
      for (const node of nodes) {
        map.set(node.key, node);
        walk(node.children);
      }
    };
    for (const group of groups) walk(group.nodes);
    return map;
  }, [groups]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups
      .map((group) => ({
        ...group,
        nodes: filterNodes(group.nodes, normalizedQuery)
      }))
      .filter((group) => group.nodes.length > 0);
  }, [groups, normalizedQuery]);

  const trimmedQuery = query.trim();
  const canCreate =
    trimmedQuery.length > 0 &&
    !addedKeys.has(trimmedQuery.toLowerCase()) &&
    !newLabels.some(
      (label) => label.toLowerCase() === trimmedQuery.toLowerCase()
    ) &&
    ![...nodeByKey.values()].some(
      (node) => node.label.toLowerCase() === trimmedQuery.toLowerCase()
    );

  const selectedCount = selectedKeys.length + newLabels.length;
  const selectedKeySet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  // A search already narrows the tree, so matches stay open regardless of the
  // collapsed state the user left behind.
  const isSearching = normalizedQuery.length > 0;
  const expandableKeys = useMemo(
    () => [
      ...new Set(collectExpandableKeys(groups.flatMap((group) => group.nodes)))
    ],
    [groups]
  );
  const allExpanded =
    expandableKeys.length > 0 && expandedKeys.length === expandableKeys.length;

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const createFromQuery = () => {
    if (!canCreate) return;
    setNewLabels((prev) => [...prev, trimmedQuery]);
    setQuery('');
  };

  const handleConfirm = () => {
    const selections: CarePlanPickerSelection[] = [];
    for (const key of selectedKeys) {
      const node = nodeByKey.get(key);
      // Parents with sub-items are headers only — never checklist selections.
      if (!node || node.children.length > 0) continue;
      selections.push({
        label: node.label,
        systemConfigId: node.systemConfigId,
        categoryKey: node.categoryKey
      });
    }
    for (const label of newLabels) selections.push({ label });
    onConfirm(selections);
    onClose();
  };

  const renderNodes = (nodes: PickerNode[]) =>
    nodes.map((node) => {
      const isAdded = addedKeys.has(node.label.toLowerCase());
      const isSelected = selectedKeys.includes(node.key);
      const hasChildren = node.children.length > 0;
      // Parent with sub-items = group header, not a checklist row.
      const canSelectAsChecklist = !hasChildren;
      const isExpanded =
        hasChildren && (isSearching || expandedKeys.includes(node.key));
      const hiddenSelectedCount =
        hasChildren && !isExpanded
          ? countSelectedDescendants(node, selectedKeySet)
          : 0;

      return (
        <li key={node.key}>
          <div
            className={clsx(
              'flex items-center gap-1 transition-colors',
              canSelectAsChecklist && !isAdded && 'hover:bg-primary/8'
            )}
            style={{ paddingLeft: 8 + (node.depth - 1) * 22 }}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpanded(node.key)}
                disabled={isSearching}
                className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                aria-expanded={isExpanded}
                aria-label={
                  isExpanded
                    ? t('form.carePlanPickerCollapse', { label: node.label })
                    : t('form.carePlanPickerExpand', { label: node.label })
                }
              >
                <Icon
                  name="downarrow"
                  className={clsx(
                    'icon-wrapper h-3 w-3 transition-transform duration-200',
                    !isExpanded && '-rotate-90'
                  )}
                />
              </button>
            ) : (
              <span aria-hidden className="w-6 shrink-0" />
            )}
            <label
              className={clsx(
                'flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-3',
                !canSelectAsChecklist || isAdded
                  ? 'cursor-not-allowed opacity-60'
                  : 'cursor-pointer'
              )}
            >
              {canSelectAsChecklist ? (
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                  checked={isAdded || isSelected}
                  disabled={isAdded}
                  onChange={() => toggleKey(node.key)}
                />
              ) : (
                <span
                  aria-hidden
                  className="h-4 w-4 shrink-0"
                  title={t('form.carePlanPickerParentOnly')}
                />
              )}
              <span
                className={clsx(
                  'min-w-0 break-words text-sm',
                  node.isParent || hasChildren
                    ? 'font-bold text-foreground'
                    : 'font-medium text-muted-foreground'
                )}
              >
                {node.label}
              </span>
              {hasChildren ? (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {t('form.carePlanPickerItemCount', {
                    count: countNodes(node.children)
                  })}
                </span>
              ) : null}
              {hiddenSelectedCount > 0 ? (
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  {t('form.carePlanPickerSelectedInside', {
                    count: hiddenSelectedCount
                  })}
                </span>
              ) : null}
              {isAdded ? (
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {t('form.carePlanAlreadyAdded')}
                </span>
              ) : null}
            </label>
            {node.isCustom ? (
              <button
                type="button"
                className="mr-2 shrink-0 rounded p-1.5 transition-colors hover:bg-red/10"
                onClick={() => onDeleteCustomOption(node.label)}
                title={t('form.deleteCustomOption')}
              >
                <Icon
                  name="delete"
                  className="h-3.5 w-3.5 text-muted-foreground transition-colors hover:text-red"
                />
              </button>
            ) : null}
          </div>
          {hasChildren && isExpanded ? (
            <ul className="divide-y divide-border/60 border-t border-border/60">
              {renderNodes(node.children)}
            </ul>
          ) : null}
        </li>
      );
    });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('form.carePlanPickerTitle')}
      width="md"
      parentClassName="z-[60]"
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {t('form.carePlanPickerSelectedCount', { count: selectedCount })}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={onClose}
              className="rounded-10px!"
            />
            <Button
              type="button"
              variant="filled"
              title={t('form.carePlanPickerAdd')}
              isDisabled={selectedCount === 0}
              onClick={handleConfirm}
              className="rounded-10px!"
            />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
            <Icon
              name="search"
              className="icon-wrapper h-4 w-4 text-muted-foreground"
            />
          </span>
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                createFromQuery();
              }
            }}
            placeholder={t('form.carePlanSearchPlaceholder')}
            className="w-full rounded-14px border border-border bg-card py-2.5 pl-9 pr-3 text-sm text-foreground outline-none transition-colors focus:border-primary"
          />
        </div>

        {canCreate ? (
          <button
            type="button"
            onClick={createFromQuery}
            className="flex items-center gap-2 rounded-10px border border-dashed border-primary/60 px-3 py-2.5 text-left text-sm text-primary transition-colors hover:bg-primary/8"
          >
            <Icon name="plus" className="icon-wrapper h-3.5 w-3.5" />
            {t('form.addCarePlanOption', { input: trimmedQuery })}
          </button>
        ) : null}

        {newLabels.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {newLabels.map((label) => (
              <span
                key={label}
                className="flex items-center gap-1.5 rounded-full bg-primary/10 py-1 pl-3 pr-1.5 text-xs font-medium text-primary"
              >
                {label}
                <button
                  type="button"
                  onClick={() =>
                    setNewLabels((prev) => prev.filter((l) => l !== label))
                  }
                  className="rounded-full p-0.5 hover:bg-primary/20"
                  aria-label={t('form.carePlanPickerRemoveNew', { label })}
                >
                  <Icon name="close" className="icon-wrapper h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {expandableKeys.length > 0 && !isSearching ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setExpandedKeys(allExpanded ? [] : [...expandableKeys])
              }
              className="text-xs font-semibold text-primary transition-colors hover:underline"
            >
              {allExpanded
                ? t('form.carePlanPickerCollapseAll')
                : t('form.carePlanPickerExpandAll')}
            </button>
          </div>
        ) : null}

        <div className="max-h-[50vh] overflow-y-auto rounded-10px border border-border bg-card">
          {visibleGroups.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t('form.carePlanPickerEmpty')}
            </p>
          ) : (
            visibleGroups.map((group) => (
              <div key={group.key}>
                <div className="sticky top-0 z-10 flex items-center gap-2 border-y border-border bg-muted px-3 py-2.5">
                  {group.color ? (
                    <span
                      aria-hidden
                      className="h-3.5 w-3.5 shrink-0 rounded border border-border"
                      style={{ backgroundColor: group.color }}
                    />
                  ) : null}
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    {group.label}
                  </span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {t('form.carePlanPickerItemCount', {
                      count: countNodes(group.nodes)
                    })}
                  </span>
                </div>
                <ul className="divide-y divide-border/60">
                  {renderNodes(group.nodes)}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};

export default CarePlanItemPickerModal;
