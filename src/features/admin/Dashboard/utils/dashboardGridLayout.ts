import type {
  AdminDashboardWidgetKey,
  AdminDashboardWidgetPlacementDTO,
  AdminDashboardWidgetSpan
} from '@api/types/dashboard.dto';

export const HALF_DROP_PREFIX = 'half:';
export const FULL_DROP_PREFIX = 'full:';
export const PALETTE_DRAG_PREFIX = 'palette:';

export type DashboardGridWidgetCell = {
  kind: 'widget';
  widget: AdminDashboardWidgetPlacementDTO;
};

export type DashboardGridGhostCell = {
  kind: 'ghost';
  widget: AdminDashboardWidgetPlacementDTO;
};

export type DashboardGridEmptyHalfCell = {
  kind: 'empty-half';
  dropId: string;
  anchorKey: AdminDashboardWidgetKey;
};

export type DashboardGridColumnCell =
  | DashboardGridWidgetCell
  | DashboardGridGhostCell
  | DashboardGridEmptyHalfCell;

export type DashboardGridRow =
  | {
      kind: 'full';
      cell: DashboardGridWidgetCell | DashboardGridGhostCell;
    }
  | {
      kind: 'pair';
      left: DashboardGridColumnCell;
      right: DashboardGridColumnCell;
    };

export type DashboardFullInsertZone = {
  kind: 'full-insert';
  dropId: string;
  insertAtOrder: number;
};

export type DashboardEditSection =
  | DashboardFullInsertZone
  | { kind: 'row'; row: DashboardGridRow };

export type DashboardDropTarget =
  | { type: 'half-right'; anchorKey: AdminDashboardWidgetKey }
  | { type: 'full-row'; insertAtOrder: number }
  | { type: 'widget'; key: AdminDashboardWidgetKey };

export const sortWidgetsByOrder = (
  widgets: AdminDashboardWidgetPlacementDTO[]
): AdminDashboardWidgetPlacementDTO[] =>
  [...widgets].sort((a, b) => a.order - b.order);

export const reindexWidgets = (
  widgets: AdminDashboardWidgetPlacementDTO[]
): AdminDashboardWidgetPlacementDTO[] =>
  widgets.map((widget, index) => ({
    ...widget,
    order: index,
    span: widget.span === 'half' ? 'half' : 'full'
  }));

export const halfDropId = (anchorKey: AdminDashboardWidgetKey): string =>
  `${HALF_DROP_PREFIX}${anchorKey}`;

export const fullDropId = (insertAtOrder: number): string =>
  `${FULL_DROP_PREFIX}${insertAtOrder}`;

export const paletteDragId = (widgetKey: AdminDashboardWidgetKey): string =>
  `${PALETTE_DRAG_PREFIX}${widgetKey}`;

export const parsePaletteDragId = (
  dragId: string
): AdminDashboardWidgetKey | null => {
  if (!dragId.startsWith(PALETTE_DRAG_PREFIX)) return null;
  return dragId.slice(PALETTE_DRAG_PREFIX.length) as AdminDashboardWidgetKey;
};

export const isPaletteDragId = (dragId: string | number): boolean =>
  String(dragId).startsWith(PALETTE_DRAG_PREFIX);

export const parseDropTarget = (
  overId: string | number | undefined
): DashboardDropTarget | null => {
  if (overId == null) return null;

  const id = String(overId);
  if (id.startsWith(HALF_DROP_PREFIX)) {
    return {
      type: 'half-right',
      anchorKey: id.slice(HALF_DROP_PREFIX.length) as AdminDashboardWidgetKey
    };
  }

  if (id.startsWith(FULL_DROP_PREFIX)) {
    const insertAtOrder = Number.parseInt(
      id.slice(FULL_DROP_PREFIX.length),
      10
    );
    if (Number.isNaN(insertAtOrder)) return null;
    return { type: 'full-row', insertAtOrder };
  }

  return { type: 'widget', key: id as AdminDashboardWidgetKey };
};

const toSpan = (span?: AdminDashboardWidgetSpan): AdminDashboardWidgetSpan =>
  span === 'half' ? 'half' : 'full';

const asCell = (
  widget: AdminDashboardWidgetPlacementDTO,
  draggingKey?: AdminDashboardWidgetKey | null
): DashboardGridWidgetCell | DashboardGridGhostCell =>
  draggingKey === widget.key
    ? { kind: 'ghost', widget }
    : { kind: 'widget', widget };

const emptyHalfCell = (
  anchorKey: AdminDashboardWidgetKey
): DashboardGridEmptyHalfCell => ({
  kind: 'empty-half',
  dropId: halfDropId(anchorKey),
  anchorKey
});

export const packWidgetsIntoRows = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggingKey?: AdminDashboardWidgetKey | null
): DashboardGridRow[] => {
  const sorted = sortWidgetsByOrder(widgets);
  const rows: DashboardGridRow[] = [];
  let index = 0;

  while (index < sorted.length) {
    const widget = sorted[index];
    const span = toSpan(widget.span);

    if (span === 'full') {
      rows.push({
        kind: 'full',
        cell: asCell(widget, draggingKey)
      });
      index += 1;
      continue;
    }

    const next = sorted[index + 1];
    if (next && toSpan(next.span) === 'half') {
      rows.push({
        kind: 'pair',
        left: asCell(widget, draggingKey),
        right: asCell(next, draggingKey)
      });
      index += 2;
      continue;
    }

    rows.push({
      kind: 'pair',
      left: asCell(widget, draggingKey),
      right: emptyHalfCell(widget.key)
    });
    index += 1;
  }

  return rows;
};

export const buildEditSections = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggingKey?: AdminDashboardWidgetKey | null
): DashboardEditSection[] => {
  const rows = packWidgetsIntoRows(widgets, draggingKey);
  const sections: DashboardEditSection[] = [
    {
      kind: 'full-insert',
      dropId: fullDropId(0),
      insertAtOrder: 0
    }
  ];

  let insertAtOrder = 0;

  for (const row of rows) {
    sections.push({ kind: 'row', row });

    if (row.kind === 'full') {
      insertAtOrder += 1;
    } else {
      if (row.left.kind === 'widget' || row.left.kind === 'ghost') {
        insertAtOrder += 1;
      }
      if (row.right.kind === 'widget' || row.right.kind === 'ghost') {
        insertAtOrder += 1;
      }
    }

    sections.push({
      kind: 'full-insert',
      dropId: fullDropId(insertAtOrder),
      insertAtOrder
    });
  }

  return sections;
};

export const applyDashboardDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggedKey: AdminDashboardWidgetKey,
  target: DashboardDropTarget
): AdminDashboardWidgetPlacementDTO[] => {
  if (target.type === 'half-right') {
    return applyHalfRightDrop(widgets, draggedKey, target.anchorKey);
  }

  if (target.type === 'full-row') {
    return applyFullRowDrop(widgets, draggedKey, target.insertAtOrder);
  }

  return applyWidgetDrop(widgets, draggedKey, target.key);
};

export const applyPaletteDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  widgetKey: AdminDashboardWidgetKey,
  target: DashboardDropTarget
): AdminDashboardWidgetPlacementDTO[] => {
  if (widgets.some((widget) => widget.key === widgetKey)) {
    return widgets;
  }

  if (target.type === 'half-right') {
    return applyPaletteHalfRightDrop(widgets, widgetKey, target.anchorKey);
  }

  if (target.type === 'full-row') {
    return applyPaletteFullRowDrop(widgets, widgetKey, target.insertAtOrder);
  }

  return applyPaletteBeforeWidget(widgets, widgetKey, target.key);
};

const applyPaletteHalfRightDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  widgetKey: AdminDashboardWidgetKey,
  anchorKey: AdminDashboardWidgetKey
): AdminDashboardWidgetPlacementDTO[] => {
  const anchorIndex = widgets.findIndex((widget) => widget.key === anchorKey);
  if (anchorIndex < 0) return widgets;

  const anchor = widgets[anchorIndex];
  if (toSpan(anchor.span) === 'full') {
    return widgets;
  }

  const next = [...widgets];
  next[anchorIndex] = { ...anchor, span: 'half' };

  const following = next[anchorIndex + 1];
  if (following && toSpan(following.span) === 'half') {
    next[anchorIndex + 1] = { ...following, span: 'full' };
  }

  next.splice(anchorIndex + 1, 0, { key: widgetKey, order: 0, span: 'half' });
  return reindexWidgets(next);
};

const applyPaletteFullRowDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  widgetKey: AdminDashboardWidgetKey,
  insertAtOrder: number
): AdminDashboardWidgetPlacementDTO[] => {
  const next = [...widgets];
  const boundedIndex = Math.max(0, Math.min(insertAtOrder, next.length));
  next.splice(boundedIndex, 0, { key: widgetKey, order: 0, span: 'full' });
  return reindexWidgets(next);
};

const applyPaletteBeforeWidget = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  widgetKey: AdminDashboardWidgetKey,
  beforeKey: AdminDashboardWidgetKey
): AdminDashboardWidgetPlacementDTO[] => {
  const sorted = sortWidgetsByOrder(widgets);
  const targetIndex = sorted.findIndex((widget) => widget.key === beforeKey);
  if (targetIndex < 0) return widgets;

  const next = [...sorted];
  next.splice(targetIndex, 0, { key: widgetKey, order: 0, span: 'full' });
  return reindexWidgets(next);
};

const applyHalfRightDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggedKey: AdminDashboardWidgetKey,
  anchorKey: AdminDashboardWidgetKey
): AdminDashboardWidgetPlacementDTO[] => {
  const dragged = widgets.find((widget) => widget.key === draggedKey);
  if (!dragged || anchorKey === draggedKey) return widgets;

  const next = widgets.filter((widget) => widget.key !== draggedKey);
  const anchorIndex = next.findIndex((widget) => widget.key === anchorKey);
  if (anchorIndex < 0) return widgets;

  const anchor = next[anchorIndex];
  if (toSpan(anchor.span) === 'full') {
    return widgets;
  }

  next[anchorIndex] = { ...anchor, span: 'half' };

  const following = next[anchorIndex + 1];
  if (following && toSpan(following.span) === 'half') {
    next[anchorIndex + 1] = { ...following, span: 'full' };
  }

  next.splice(anchorIndex + 1, 0, { ...dragged, span: 'half' });
  return reindexWidgets(next);
};

const applyFullRowDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggedKey: AdminDashboardWidgetKey,
  insertAtOrder: number
): AdminDashboardWidgetPlacementDTO[] => {
  const dragged = widgets.find((widget) => widget.key === draggedKey);
  if (!dragged) return widgets;

  const next = widgets.filter((widget) => widget.key !== draggedKey);
  const boundedIndex = Math.max(0, Math.min(insertAtOrder, next.length));
  next.splice(boundedIndex, 0, { ...dragged, span: 'full' });
  return reindexWidgets(next);
};

const applyWidgetDrop = (
  widgets: AdminDashboardWidgetPlacementDTO[],
  draggedKey: AdminDashboardWidgetKey,
  targetKey: AdminDashboardWidgetKey
): AdminDashboardWidgetPlacementDTO[] => {
  if (draggedKey === targetKey) return widgets;

  const sorted = sortWidgetsByOrder(widgets);
  const oldIndex = sorted.findIndex((widget) => widget.key === draggedKey);
  const newIndex = sorted.findIndex((widget) => widget.key === targetKey);
  if (oldIndex < 0 || newIndex < 0) return widgets;

  const next = [...sorted];
  const [moved] = next.splice(oldIndex, 1);
  next.splice(newIndex, 0, moved);
  return reindexWidgets(next);
};
