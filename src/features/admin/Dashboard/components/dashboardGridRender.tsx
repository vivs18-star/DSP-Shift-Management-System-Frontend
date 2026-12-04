import { useDraggable, useDroppable } from '@dnd-kit/core';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { renderAdminDashboardWidget } from './widgets/widgetRegistry';
import { FullWidthIcon, HalfWidthIcon } from './WidgetSpanIcons';

import type {
  DashboardEditSection,
  DashboardGridColumnCell,
  DashboardGridRow
} from '../utils/dashboardGridLayout';
import type {
  AdminDashboardWidgetKey,
  AdminDashboardWidgetSpan
} from '@api/types/dashboard.dto';

export type DashboardGridRenderOptions = {
  isEditing: boolean;
  activeOverId: string | null;
  widgetLabels: Record<AdminDashboardWidgetKey, string>;
  onRemove: (key: AdminDashboardWidgetKey) => void;
  onToggleWidth: (key: AdminDashboardWidgetKey) => void;
  halfSlotLabel: string;
  fullSlotLabel: string;
  isDragSession: boolean;
};

type DropSlotProps = {
  dropId: string;
  span: AdminDashboardWidgetSpan;
  isEditing: boolean;
  isActive: boolean;
  isDragSession: boolean;
  label: string;
  compact?: boolean;
};

const DropSlot = ({
  dropId,
  span,
  isEditing,
  isActive,
  isDragSession,
  label,
  compact = false
}: DropSlotProps) => {
  const { setNodeRef, isOver } = useDroppable({
    id: dropId,
    disabled: !isEditing || !isDragSession
  });

  if (!isEditing || !isDragSession) return null;

  const highlighted = isActive || isOver;

  return (
    <div
      ref={setNodeRef}
      className={clsx(
        'flex items-center justify-center rounded-xl border-2 border-dashed transition-all duration-150',
        span === 'half'
          ? 'min-h-44'
          : compact
            ? 'min-h-10 py-3'
            : 'min-h-16 py-5',
        highlighted
          ? 'scale-[1.01] border-primary bg-primary/15 text-primary'
          : 'border-primary/40 bg-primary/5 text-primary/80'
      )}
      aria-hidden
    >
      <div className="flex flex-col items-center gap-1.5 px-3 text-center">
        <span
          className={clsx(
            'flex items-center justify-center rounded-full border-2 border-dashed',
            highlighted
              ? 'h-10 w-10 border-primary/60 bg-background/90'
              : 'h-8 w-8 border-muted-foreground/30 bg-background/80'
          )}
        >
          <Icon name="plus" className={highlighted ? 'h-5 w-5' : 'h-4 w-4'} />
        </span>
        <span
          className={clsx('font-medium', compact ? 'text-[11px]' : 'text-xs')}
        >
          {label}
        </span>
      </div>
    </div>
  );
};

type DashboardWidgetCardProps = {
  widgetKey: AdminDashboardWidgetKey;
  span: AdminDashboardWidgetSpan;
  isEditing: boolean;
  isGhost: boolean;
  label: string;
  onRemove: (key: AdminDashboardWidgetKey) => void;
  onToggleWidth: (key: AdminDashboardWidgetKey) => void;
};

const DashboardWidgetCard = ({
  widgetKey,
  span,
  isEditing,
  isGhost,
  label,
  onRemove,
  onToggleWidth
}: DashboardWidgetCardProps) => {
  const { t } = useTranslation('dashboard');
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: widgetKey,
      disabled: !isEditing || isGhost
    });

  const { setNodeRef: setDropRef, isOver: isWidgetOver } = useDroppable({
    id: widgetKey,
    disabled: !isEditing || isGhost
  });

  const content = renderAdminDashboardWidget(widgetKey);
  if (!content) return null;

  const allowWidgetInteraction =
    isEditing && widgetKey === 'QUICK_ACTIONS';

  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    setDropRef(node);
  };

  return (
    <div
      ref={setRefs}
      className={clsx(
        'relative min-w-0',
        isEditing && 'rounded-xl border border-dashed border-border p-4',
        isGhost && 'border-muted-foreground/25 bg-muted/10',
        isWidgetOver && isEditing && !isGhost && 'ring-2 ring-primary/20'
      )}
    >
      {isGhost ? (
        <div className="flex min-h-44 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/20 px-4 py-8">
          <span className="text-center text-sm font-medium text-muted-foreground">
            {label}
          </span>
        </div>
      ) : (
        <>
          {isEditing ? (
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  ref={setActivatorNodeRef}
                  {...attributes}
                  {...listeners}
                  className={clsx(
                    'flex min-h-10 min-w-10 shrink-0 touch-none items-center justify-center rounded-lg',
                    isDragging
                      ? 'cursor-grabbing bg-muted'
                      : 'cursor-grab hover:bg-muted active:cursor-grabbing'
                  )}
                  aria-label={t('layoutEditor.dragHandle')}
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
                <span className="shrink-0 text-sm font-medium text-foreground">
                  {label}
                </span>
                {widgetKey === 'QUICK_ACTIONS' ? (
                  <p className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
                    {t('quickActionsCustomize.customizeHint')}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <div
                  className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5"
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label={t('layoutEditor.widthHalf')}
                    aria-pressed={span === 'half'}
                    title={t('layoutEditor.widthHalf')}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (span !== 'half') onToggleWidth(widgetKey);
                    }}
                    className={clsx(
                      'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors',
                      span === 'half'
                        ? 'bg-background text-primary shadow-sm'
                        : 'text-muted-foreground hover:bg-background/80 hover:text-foreground'
                    )}
                  >
                    <HalfWidthIcon />
                  </button>
                  <button
                    type="button"
                    aria-label={t('layoutEditor.widthFull')}
                    aria-pressed={span === 'full'}
                    title={t('layoutEditor.widthFull')}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (span !== 'full') onToggleWidth(widgetKey);
                    }}
                    className={clsx(
                      'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors',
                      span === 'full'
                        ? 'bg-background text-primary shadow-sm'
                        : 'text-muted-foreground hover:bg-background/80 hover:text-foreground'
                    )}
                  >
                    <FullWidthIcon />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={t('layoutEditor.removeWidget')}
                  title={t('layoutEditor.removeWidget')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(widgetKey);
                  }}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                >
                  <Icon name="delete" className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}
          <div
            className={clsx(
              isEditing &&
                !allowWidgetInteraction &&
                'pointer-events-none select-none',
              allowWidgetInteraction && 'pointer-events-auto',
              isWidgetOver && isEditing && !allowWidgetInteraction && 'opacity-40'
            )}
            {...(isEditing && !allowWidgetInteraction ? { inert: true } : {})}
          >
            {content}
          </div>
        </>
      )}
    </div>
  );
};

const renderColumnCell = (
  cell: DashboardGridColumnCell,
  options: DashboardGridRenderOptions
) => {
  if (cell.kind === 'empty-half') {
    if (!options.isDragSession) return null;

    return (
      <DropSlot
        key={cell.dropId}
        dropId={cell.dropId}
        span="half"
        isEditing={options.isEditing}
        isActive={options.activeOverId === cell.dropId}
        isDragSession={options.isDragSession}
        label={options.halfSlotLabel}
      />
    );
  }

  const widget = cell.widget;
  return (
    <DashboardWidgetCard
      key={widget.key}
      widgetKey={widget.key}
      span={widget.span === 'half' ? 'half' : 'full'}
      isEditing={options.isEditing}
      isGhost={cell.kind === 'ghost'}
      label={options.widgetLabels[widget.key]}
      onRemove={options.onRemove}
      onToggleWidth={options.onToggleWidth}
    />
  );
};

export const renderGridRow = (
  row: DashboardGridRow,
  options: DashboardGridRenderOptions
) => {
  if (row.kind === 'full') {
    const widget = row.cell.widget;
    return (
      <div key={`row-full-${widget.key}`}>
        {renderColumnCell(
          row.cell.kind === 'ghost'
            ? row.cell
            : { kind: 'widget', widget: row.cell.widget },
          options
        )}
      </div>
    );
  }

  const isLoneHalfRow = row.right.kind === 'empty-half';

  if (isLoneHalfRow && !options.isDragSession) {
    return (
      <div
        key={`row-pair-${row.left.kind === 'widget' || row.left.kind === 'ghost' ? row.left.widget.key : 'left'}-lone`}
        className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8"
      >
        {renderColumnCell(row.left, options)}
      </div>
    );
  }

  return (
    <div
      key={`row-pair-${row.left.kind === 'empty-half' ? row.left.dropId : row.left.kind === 'widget' || row.left.kind === 'ghost' ? row.left.widget.key : 'left'}-${row.right.kind === 'empty-half' ? row.right.dropId : row.right.kind === 'widget' || row.right.kind === 'ghost' ? row.right.widget.key : 'right'}`}
      className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8"
    >
      {renderColumnCell(row.left, options)}
      {renderColumnCell(row.right, options)}
    </div>
  );
};

export const renderEditSection = (
  section: DashboardEditSection,
  options: DashboardGridRenderOptions
) => {
  if (section.kind === 'full-insert') {
    if (!options.isDragSession) return null;

    return (
      <DropSlot
        key={section.dropId}
        dropId={section.dropId}
        span="full"
        isEditing={options.isEditing}
        isActive={options.activeOverId === section.dropId}
        isDragSession={options.isDragSession}
        label={options.fullSlotLabel}
        compact
      />
    );
  }

  return (
    <div
      key={`section-row-${section.row.kind === 'full' ? section.row.cell.widget.key : 'pair'}`}
    >
      {renderGridRow(section.row, options)}
    </div>
  );
};

export const renderViewWidget = (
  widgetKey: AdminDashboardWidgetKey,
  label: string,
  options: Pick<DashboardGridRenderOptions, 'widgetLabels'>
) => {
  void label;
  void options;
  const content = renderAdminDashboardWidget(widgetKey);
  if (!content) return null;
  return content;
};
