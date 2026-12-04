import { useFetchBillingReport } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateShort } from '@/helper/dateUtils';

import DashboardWidgetShell from './DashboardWidgetShell';

const BillingSnapshotWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('BILLING');
  const { data, isLoading } = useFetchBillingReport(perm.canView, {
    page: 1,
    limit: 5
  });

  if (!perm.canView) return null;

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  return (
    <DashboardWidgetShell
      icon="💳"
      title={t('widgets.billing.title')}
      subtitle={t('widgets.billing.subtitle', { count: total })}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_BILLING.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && total === 0}
      emptyLabel={t('widgets.billing.empty')}
    >
      <div className="mb-3 rounded-lg bg-muted/50 px-4 py-3">
        <span className="text-xs text-muted-foreground">
          {t('widgets.billing.readyCount')}
        </span>
        <p className="text-2xl font-bold text-foreground">{total}</p>
      </div>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.visitId}
            className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {row.dspName} → {row.clientName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {row.shiftStartDate
                  ? formatDateShort(row.shiftStartDate)
                  : t('widgets.billing.noDate')}{' '}
                · {row.totalTime}
              </p>
            </div>
            <span className="shrink-0 text-xs font-medium text-primary">
              {row.previouslyExported
                ? t('widgets.billing.exported')
                : t('widgets.billing.ready')}
            </span>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default BillingSnapshotWidget;
