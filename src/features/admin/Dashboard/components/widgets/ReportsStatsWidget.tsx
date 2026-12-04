import { useMemo } from 'react';

import { useFetchReportStatistics } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import DashboardWidgetShell from './DashboardWidgetShell';

const ReportsStatsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('REPORTS');

  const dateRange = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0]
    };
  }, []);

  const { data, isLoading } = useFetchReportStatistics(perm.canView, dateRange);

  if (!perm.canView) return null;

  const stats = [
    {
      label: t('widgets.reports.totalShifts'),
      value: data?.totalShifts ?? 0
    },
    {
      label: t('widgets.reports.totalHours'),
      value: data?.totalHours ?? '0'
    },
    {
      label: t('widgets.reports.uniqueDsps'),
      value: data?.uniqueDsps ?? 0
    },
    {
      label: t('widgets.reports.uniqueClients'),
      value: data?.uniqueClients ?? 0
    }
  ];

  return (
    <DashboardWidgetShell
      icon="📊"
      title={t('widgets.reports.title')}
      subtitle={t('widgets.reports.subtitle')}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_REPORTS.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={false}
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-muted/30 px-3 py-3"
          >
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </DashboardWidgetShell>
  );
};

export default ReportsStatsWidget;
