import { useEffect, useState } from 'react';

import {
  useGetOrganizationSettings,
  useUpdateOrganizationSettings
} from '@api/organization';
import {
  DSP_VIEW_BLOCK_DEFAULT_ORDER,
  type DspViewBlockId,
  resolveDspViewBlockOrder
} from '@constant/dspViewBlockOrder';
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
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import { toast } from '@lib/Common/Toast/toast';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { OrganizationData } from '@api/repositories/organization';

const SortableBlockCard = ({
  id,
  index,
  total,
  canEdit,
  onMove
}: {
  id: DspViewBlockId;
  index: number;
  total: number;
  canEdit: boolean;
  onMove: (index: number, direction: -1 | 1) => void;
}) => {
  const { t } = useTranslation('systemSettings');
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id, disabled: !canEdit });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1
      }}
      className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
    >
      {canEdit ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="flex min-h-11 min-w-11 shrink-0 cursor-grab items-center justify-center rounded-lg hover:bg-muted active:cursor-grabbing touch-none"
          aria-label={t('dspViewEditor.dragHandle')}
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
      <p className="min-w-0 flex-1 text-sm font-medium text-foreground">
        {t(`dspViewEditor.blocks.${id}`)}
      </p>
      {canEdit ? (
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="outline"
            title={t('dspViewEditor.moveUp')}
            isDisabled={index === 0}
            onClick={() => onMove(index, -1)}
            className="rounded-10px! px-3! py-2!"
          />
          <Button
            type="button"
            variant="outline"
            title={t('dspViewEditor.moveDown')}
            isDisabled={index === total - 1}
            onClick={() => onMove(index, 1)}
            className="rounded-10px! px-3! py-2!"
          />
        </div>
      ) : null}
    </li>
  );
};

const DspViewEditorTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: settingsDataRaw, isFetched } = useGetOrganizationSettings();
  const settingsData = settingsDataRaw as OrganizationData | undefined;
  const { mutate: updateSettings, isPending: isUpdating } =
    useUpdateOrganizationSettings();

  const [order, setOrder] = useState<DspViewBlockId[]>(
    DSP_VIEW_BLOCK_DEFAULT_ORDER
  );

  useEffect(() => {
    if (!isFetched) return;
    setOrder(resolveDspViewBlockOrder(settingsData?.dspViewBlockOrder));
  }, [isFetched, settingsData?.dspViewBlockOrder]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setOrder((current) => {
      const oldIndex = current.indexOf(String(active.id) as DspViewBlockId);
      const newIndex = current.indexOf(String(over.id) as DspViewBlockId);
      if (oldIndex < 0 || newIndex < 0) return current;
      return arrayMove(current, oldIndex, newIndex);
    });
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= order.length) return;
    setOrder((current) => arrayMove(current, index, next));
  };

  const handleSave = () => {
    updateSettings(
      { dspViewBlockOrder: order },
      {
        onSuccess: () => {
          toast.success(t('dspViewEditor.toast.saved'));
        },
        onError: () => {
          toast.error(t('dspViewEditor.toast.saveFailed'));
        }
      }
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm leading-5 text-muted-foreground">
        {t('tabs.DSP_VIEW_EDITOR.description')}
      </p>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t('dspViewEditor.fixedTitle')}
        </h3>
        <ul className="flex flex-col gap-2">
          {(['fixedHeader', 'fixedClient', 'fixedClockOut'] as const).map(
            (key) => (
              <li
                key={key}
                className="rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
              >
                {t(`dspViewEditor.${key}`)}
              </li>
            )
          )}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t('dspViewEditor.sortableTitle')}
        </h3>
        <DndContext
          sensors={perm.canEdit ? sensors : []}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul
              className={clsx(
                'flex flex-col gap-2',
                !perm.canEdit && 'pointer-events-none'
              )}
            >
              {order.map((id, index) => (
                <SortableBlockCard
                  key={id}
                  id={id}
                  index={index}
                  total={order.length}
                  canEdit={perm.canEdit}
                  onMove={handleMove}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </section>

      {perm.canEdit ? (
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('dspViewEditor.resetToDefault')}
            onClick={() => setOrder([...DSP_VIEW_BLOCK_DEFAULT_ORDER])}
            className="rounded-10px! font-semibold! px-8!"
          />
          <Button
            type="button"
            variant="filled"
            title={isUpdating ? t('shared.saving') : t('common:buttons.save')}
            isDisabled={isUpdating}
            onClick={handleSave}
            className="rounded-10px! font-semibold! px-8!"
          />
        </div>
      ) : null}
    </div>
  );
};

export default DspViewEditorTab;
