import { useFetchAllVisits, useFetchOrgVisitStatistics } from '@api/newShift';
import { DashboardStatisticsDTO } from '@api/types/visits.dto';
import { ROUTES } from '@constant/routesPath';
import { combineName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import DashboardWidgetShell from './DashboardWidgetShell';

const RecentVisitsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('WORK');
  const { data: stats, isLoading: statsLoading } = useFetchOrgVisitStatistics();
  const { data: visitsData, isLoading: visitsLoading } = useFetchAllVisits(
    perm.canView,
    {
      page: 1,
      limit: 5,
      sortColumn: 'startedAt',
      sortOrder: 'DESC'
    }
  );

  if (!perm.canView) return null;

  const visitStats = stats as DashboardStatisticsDTO | undefined;
  const rows = visitsData?.rows ?? [];
  const isLoading = statsLoading || visitsLoading;

  return (
    <DashboardWidgetShell
      icon="🗓️"
      title={t('widgets.visits.title')}
      subtitle={t('widgets.visits.subtitle')}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_VISITS.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && rows.length === 0}
      emptyLabel={t('widgets.visits.empty')}
    >
      {visitStats ? (
        <div className="mb-4 grid grid-cols-3 gap-2">
          {[
            { label: t('widgets.visits.today'), value: visitStats.today },
            {
              label: t('widgets.visits.thisWeek'),
              value: visitStats.thisWeek
            },
            {
              label: t('widgets.visits.thisMonth'),
              value: visitStats.thisMonth
            }
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-muted/40 px-2 py-2 text-center"
            >
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="text-base font-semibold text-foreground">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      <ul className="space-y-2">
        {rows.map((visit) => (
          <li
            key={visit.id}
            className="rounded-lg border border-border px-3 py-2 text-sm"
          >
            <p className="font-medium text-foreground">
              {combineName({
                names: [visit.dsp?.firstName, visit.dsp?.lastName]
              })}{' '}
              →{' '}
              {combineName({
                names: [visit.patient?.firstName, visit.patient?.lastName]
              })}
            </p>
            <p className="text-xs text-muted-foreground">
              {visit.startedAt
                ? formatDateTime12Hour(visit.startedAt)
                : t('widgets.visits.noStart')}{' '}
              · {visit.status}
            </p>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default RecentVisitsWidget;
