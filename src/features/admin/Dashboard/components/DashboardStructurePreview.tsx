import { useMemo } from 'react';

import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  packWidgetsIntoRows,
  reindexWidgets,
  sortWidgetsByOrder,
  type DashboardGridColumnCell,
  type DashboardGridRow
} from '../utils/dashboardGridLayout';

import type {
  AdminDashboardLayoutSource,
  AdminDashboardWidgetPlacementDTO
} from '@api/types/dashboard.dto';

type DashboardStructurePreviewProps = {
  widgets: AdminDashboardWidgetPlacementDTO[];
  source: AdminDashboardLayoutSource;
  label: string;
};

const StructureWidgetCard = ({
  widget,
  order
}: {
  widget: AdminDashboardWidgetPlacementDTO;
  order: number;
}) => {
  const { t } = useTranslation('dashboard');

  return (
    <div className="rounded-xl border border-border bg-background px-4 py-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {t(`layoutEditor.widgets.${widget.key}`)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {widget.span === 'half'
              ? t('layoutEditor.widthHalf')
              : t('layoutEditor.widthFull')}
          </p>
        </div>
        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-primary/10 px-2 text-xs font-semibold text-primary">
          {order + 1}
        </span>
      </div>
      <div className="mt-4 space-y-2" aria-hidden>
        <div className="h-2.5 w-2/3 rounded bg-muted" />
        <div className="h-2.5 w-full rounded bg-muted/80" />
        <div className="h-2.5 w-5/6 rounded bg-muted/60" />
      </div>
    </div>
  );
};

const cellWidget = (
  cell: DashboardGridColumnCell
): AdminDashboardWidgetPlacementDTO | null =>
  cell.kind === 'widget' || cell.kind === 'ghost' ? cell.widget : null;

const StructureRow = ({ row }: { row: DashboardGridRow }) => {
  if (row.kind === 'full') {
    const widget = cellWidget(row.cell);
    if (!widget) return null;
    return <StructureWidgetCard widget={widget} order={widget.order} />;
  }

  const left = cellWidget(row.left);
  const right = cellWidget(row.right);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {left ? <StructureWidgetCard widget={left} order={left.order} /> : null}
      {right ? (
        <StructureWidgetCard widget={right} order={right.order} />
      ) : (
        <div
          className={clsx(
            'rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-8'
          )}
        />
      )}
    </div>
  );
};

const DashboardStructurePreview = ({
  widgets,
  source,
  label
}: DashboardStructurePreviewProps) => {
  const { t } = useTranslation('dashboard');

  const rows = useMemo(
    () => packWidgetsIntoRows(reindexWidgets(sortWidgetsByOrder(widgets))),
    [widgets]
  );

  if (widgets.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
        {t('viewCurrentDashboards.emptyLayout')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {t('viewCurrentDashboards.structurePreviewHint')}
        </p>
        <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground">
          {t(`layoutEditor.source.${source}`)}
        </span>
      </div>

      <p className="sr-only">
        {t('viewCurrentDashboards.structurePreviewTitle', { label })}
      </p>

      <div className="flex flex-col gap-4">
        {rows.map((row, rowIndex) => (
          <StructureRow key={`structure-row-${rowIndex}`} row={row} />
        ))}
      </div>
    </div>
  );
};

export default DashboardStructurePreview;
