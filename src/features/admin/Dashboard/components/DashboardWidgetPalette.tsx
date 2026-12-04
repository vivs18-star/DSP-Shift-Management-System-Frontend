import { useDraggable } from '@dnd-kit/core';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { paletteDragId } from '../utils/dashboardGridLayout';

import type {
  AdminDashboardWidgetCatalogItemDTO,
  AdminDashboardWidgetKey
} from '@api/types/dashboard.dto';

type PaletteItemProps = {
  widgetKey: AdminDashboardWidgetKey;
  label: string;
  isOnDashboard: boolean;
};

const PaletteItem = ({ widgetKey, label, isOnDashboard }: PaletteItemProps) => {
  const { t } = useTranslation('dashboard');
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: paletteDragId(widgetKey),
    disabled: isOnDashboard,
    data: { type: 'palette-widget', widgetKey }
  });

  return (
    <div
      ref={setNodeRef}
      {...(!isOnDashboard ? { ...attributes, ...listeners } : {})}
      className={clsx(
        'group flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-all touch-none',
        isOnDashboard
          ? 'cursor-not-allowed border-border/50 bg-muted/30 opacity-45'
          : 'cursor-grab border-border/80 bg-card shadow-sm hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md active:cursor-grabbing',
        isDragging && 'opacity-35'
      )}
      title={
        isOnDashboard
          ? t('layoutEditor.paletteAlreadyAdded')
          : t('layoutEditor.paletteDragHint')
      }
    >
      <span
        className={clsx(
          'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors',
          isOnDashboard
            ? 'bg-muted text-muted-foreground'
            : 'bg-primary/10 text-primary group-hover:bg-primary/15'
        )}
        aria-hidden
      >
        <Icon name="plus" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {isOnDashboard
            ? t('layoutEditor.paletteOnDashboard')
            : t('layoutEditor.paletteDragHint')}
        </p>
      </div>
    </div>
  );
};

type DashboardWidgetPaletteProps = {
  catalogWidgets: AdminDashboardWidgetCatalogItemDTO[];
  widgetLabels: Record<AdminDashboardWidgetKey, string>;
  activeWidgetKeys: Set<AdminDashboardWidgetKey>;
  className?: string;
};

const DashboardWidgetPalette = ({
  catalogWidgets,
  widgetLabels,
  activeWidgetKeys,
  className
}: DashboardWidgetPaletteProps) => {
  const { t } = useTranslation('dashboard');

  return (
    <div className={clsx('flex min-h-0 flex-1 flex-col', className)}>
      <div className="shrink-0 px-5 pb-4 pt-5">
        <h2 className="text-base font-semibold text-foreground">
          {t('layoutEditor.paletteTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('layoutEditor.paletteSubtitle')}
        </p>
        <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {t('layoutEditor.paletteHint')}
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-6">
        {catalogWidgets.map((widget) => (
          <PaletteItem
            key={widget.key}
            widgetKey={widget.key}
            label={widgetLabels[widget.key]}
            isOnDashboard={activeWidgetKeys.has(widget.key)}
          />
        ))}
      </div>
    </div>
  );
};

export default DashboardWidgetPalette;
