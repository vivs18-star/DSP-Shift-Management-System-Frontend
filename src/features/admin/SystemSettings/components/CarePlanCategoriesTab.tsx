import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useCreateSystemConfig,
  useDeleteSystemConfig,
  useGetSystemConfigByCategory,
  useReorderSystemConfig,
  useUpdateSystemConfig
} from '@api/systemConfig';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  type DragEndEvent,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  CLIENT_OTHER_CHECKLIST_CATEGORY,
  CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR,
  CLIENT_OTHER_CHECKLIST_CATEGORY_LABEL
} from '@features/Caregiver/NewShift/utils/carePlanLabelUtils';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { showCustomToast } from '@lib/Common/Toast';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';

import CarePlanCategoryEditModal from './CarePlanCategoryEditModal';

const CATEGORY = SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY;
const DEFAULT_NEW_COLOR = '#E5E7EB';
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

type FormState = {
  label: string;
  color: string;
  oneSummaryForSection: boolean;
};

function categoryKeyOf(item: SystemConfigItem): string {
  return String(item.metadata?.key ?? '')
    .trim()
    .toUpperCase();
}

function SortableCategoryRow({
  item,
  canEdit,
  canDelete,
  onEdit,
  onDelete
}: {
  item: SystemConfigItem;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (item: SystemConfigItem) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation(['systemSettings', 'common']);
  const color = (item.metadata?.color as string) || DEFAULT_NEW_COLOR;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: item.id, disabled: !canEdit });

  return (
    <div
      ref={setNodeRef}
      className="flex flex-col gap-2 rounded-10px border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : 1,
        backgroundColor: `${color}66`
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        {canEdit ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="flex min-h-9 min-w-9 shrink-0 cursor-grab items-center justify-center rounded-lg hover:bg-black/5 active:cursor-grabbing touch-none"
            aria-label={t('carePlanCategories.dragHandle')}
          >
            <span className="flex flex-col gap-[3px]" aria-hidden>
              {Array.from({ length: 3 }).map((_, row) => (
                <span key={row} className="flex gap-[3px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
                </span>
              ))}
            </span>
          </button>
        ) : null}
        <span
          className="h-6 w-6 shrink-0 rounded border border-border"
          style={{ backgroundColor: color }}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {item.label}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {String(item.metadata?.key ?? '')} · {color}
            {item.isSystem ? ` · ${t('carePlanCategories.systemDefault')}` : ''}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {canEdit ? (
          <button
            type="button"
            className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => onEdit(item)}
            aria-label={t('common:edit', { defaultValue: 'Edit' })}
          >
            <Icon name="edit" className="h-4 w-4" />
          </button>
        ) : null}
        {canDelete && !item.isSystem ? (
          <button
            type="button"
            className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
            onClick={() => onDelete(item.id)}
            aria-label={t('common:delete', { defaultValue: 'Delete' })}
          >
            <Icon name="delete" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

const CarePlanCategoriesTab = ({ description }: { description: string }) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: items, isLoading } = useGetSystemConfigByCategory(CATEGORY);
  const { mutate: createItem, isPending: isCreating } = useCreateSystemConfig();
  const { mutate: updateItem, isPending: isUpdating } =
    useUpdateSystemConfig(CATEGORY);
  const { mutate: deleteItem } = useDeleteSystemConfig(CATEGORY);
  const { mutate: reorderItems } = useReorderSystemConfig(CATEGORY);

  const [form, setForm] = useState<FormState>({
    label: '',
    color: DEFAULT_NEW_COLOR,
    oneSummaryForSection: false
  });
  const [error, setError] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<SystemConfigItem | null>(null);
  const [localOrder, setLocalOrder] = useState<string[]>([]);

  const rows = useMemo(() => {
    const list = Array.isArray(items) ? (items as SystemConfigItem[]) : [];
    return list
      .filter((item) => categoryKeyOf(item) !== CLIENT_OTHER_CHECKLIST_CATEGORY)
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          Number(b.isSystem) - Number(a.isSystem) ||
          a.label.localeCompare(b.label)
      );
  }, [items]);

  const orderedRows = useMemo(() => {
    if (!localOrder.length) return rows;
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = localOrder
      .map((id) => byId.get(id))
      .filter((row): row is SystemConfigItem => row != null);
    const missing = rows.filter((row) => !localOrder.includes(row.id));
    return [...ordered, ...missing];
  }, [rows, localOrder]);

  useEffect(() => {
    if (rows.length) {
      setLocalOrder(rows.map((row) => row.id));
    }
  }, [rows]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      setLocalOrder((current) => {
        const ids =
          current.length === rows.length ? current : rows.map((row) => row.id);
        const oldIndex = ids.indexOf(String(active.id));
        const newIndex = ids.indexOf(String(over.id));
        if (oldIndex < 0 || newIndex < 0) return ids;
        const next = arrayMove(ids, oldIndex, newIndex);
        reorderItems(next, {
          onError: (err) => {
            const message = isAxiosError<{ message?: string }>(err)
              ? err.response?.data?.message ||
                t('carePlanCategories.errors.reorderFailed')
              : t('carePlanCategories.errors.reorderFailed');
            showCustomToast(message, 'ERROR');
            setLocalOrder(rows.map((row) => row.id));
          }
        });
        return next;
      });
    },
    [reorderItems, rows, t]
  );

  const handleAdd = () => {
    const trimmed = form.label.trim();
    if (!trimmed) {
      setError(t('carePlanCategories.errors.labelRequired'));
      return;
    }
    if (!HEX_COLOR_RE.test(form.color)) {
      setError(t('carePlanCategories.errors.colorInvalid'));
      return;
    }
    if (
      rows.some((item) => item.label.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError(t('configList.errors.alreadyExists', { label: trimmed }));
      return;
    }
    if (
      trimmed.toLowerCase() ===
      CLIENT_OTHER_CHECKLIST_CATEGORY_LABEL.toLowerCase()
    ) {
      setError(t('carePlanCategories.errors.otherReserved'));
      return;
    }

    setError(null);
    createItem(
      {
        category: CATEGORY,
        label: trimmed,
        metadata: {
          color: form.color.toUpperCase(),
          oneSummaryForSection: form.oneSummaryForSection
        }
      },
      {
        onSuccess: () => {
          setForm({
            label: '',
            color: DEFAULT_NEW_COLOR,
            oneSummaryForSection: false
          });
        },
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message ||
              t('carePlanCategories.errors.addFailed')
            : t('carePlanCategories.errors.addFailed');
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const handleSaveEdit = (payload: {
    label: string;
    metadata: Record<string, unknown>;
  }) => {
    if (!editingItem) return;
    updateItem(
      {
        id: editingItem.id,
        data: payload
      },
      {
        onSuccess: () => setEditingItem(null),
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message ||
              t('carePlanCategories.errors.updateFailed')
            : t('carePlanCategories.errors.updateFailed');
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteItem(id, {
      onError: (err) => {
        const message = isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message ||
            t('carePlanCategories.errors.removeFailed')
          : t('carePlanCategories.errors.removeFailed');
        showCustomToast(message, 'ERROR');
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('configList.loading')}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('carePlanCategories.categoriesHeading')}
          </p>
          {perm.canEdit ? (
            <p className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.reorderHint')}
            </p>
          ) : null}
          <DndContext
            sensors={perm.canEdit ? sensors : []}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={orderedRows.map((row) => row.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="flex flex-col gap-2">
                {orderedRows.map((item) => (
                  <SortableCategoryRow
                    key={item.id}
                    item={item}
                    canEdit={perm.canEdit}
                    canDelete={perm.canDelete}
                    onEdit={setEditingItem}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('carePlanCategories.checklistItemHeading')}
        </p>
        <p className="text-xs text-muted-foreground leading-5">
          {t('carePlanCategories.otherDescription')}
        </p>
        <div className="flex items-center justify-between gap-3 rounded-10px border-2 border-dashed border-border bg-white p-3 dark:bg-card">
          <div className="flex items-center gap-3">
            <span
              className="h-6 w-6 shrink-0 rounded border border-border bg-white shadow-sm"
              style={{ backgroundColor: CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR }}
              aria-hidden
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                {CLIENT_OTHER_CHECKLIST_CATEGORY_LABEL}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {CLIENT_OTHER_CHECKLIST_CATEGORY} ·{' '}
                {CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR} ·{' '}
                {t('carePlanCategories.systemDefault')} ·{' '}
                {t('carePlanCategories.notACategory')}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t('carePlanCategories.checklistItemBadge')}
          </span>
        </div>
      </div>

      {perm.canCreate && (
        <div className="mt-2 flex flex-col gap-2 rounded-10px border border-dashed border-border p-3 sm:flex-row sm:items-end">
          <InputField
            type="text"
            label={t('carePlanCategories.labelField')}
            placeholder={t('tabs.CARE_PLAN_CATEGORY.inputPlaceholder')}
            value={form.label}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, label: e.target.value }));
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            parentClassName="flex-1 !gap-1"
            error={error || ''}
            isRequired
          />
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">
              {t('carePlanCategories.colorField')}
              <span className="ml-1 text-red-500">*</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={t('carePlanCategories.colorField')}
                className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
                value={form.color}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, color: e.target.value }));
                  if (error) setError(null);
                }}
              />
              <input
                type="text"
                className="h-9 w-24 rounded-8px border border-border bg-input-background px-2 text-xs"
                value={form.color}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, color: e.target.value }));
                  if (error) setError(null);
                }}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 self-start sm:self-end sm:pb-2">
            <input
              type="checkbox"
              className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
              checked={form.oneSummaryForSection}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  oneSummaryForSection: e.target.checked
                }))
              }
            />
            <span className="text-xs text-foreground">
              {t('carePlanCategories.edit.oneSummaryForSection')}
            </span>
          </label>
          <Button
            type="button"
            variant="filled"
            className="!px-3 !py-2 text-xs"
            isDisabled={isCreating}
            onClick={handleAdd}
            title={t('carePlanCategories.add')}
          />
        </div>
      )}

      <CarePlanCategoryEditModal
        isOpen={Boolean(editingItem)}
        item={editingItem}
        isSaving={isUpdating}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveEdit}
      />
    </div>
  );
};

export default CarePlanCategoriesTab;
