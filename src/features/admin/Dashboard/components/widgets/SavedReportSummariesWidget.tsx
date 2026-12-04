import { useDashboardReportSummaries } from '@api/savedReports';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import DashboardWidgetShell from './DashboardWidgetShell';

const SavedReportSummariesWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation(['dashboard', 'reports']);
  const perm = usePermission('REPORTS');
  const { data: summaries = [], isLoading } = useDashboardReportSummaries(
    perm.canView
  );

  if (!perm.canView) return null;

  return (
    <DashboardWidgetShell
      icon="📑"
      title={t('widgets.savedReports.title')}
      subtitle={t('widgets.savedReports.subtitle')}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_REPORTS.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={summaries.length === 0}
      emptyLabel={t('widgets.savedReports.empty')}
    >
      <div className="flex flex-col gap-4">
        {summaries.map((summary) => (
          <button
            key={summary.id}
            type="button"
            className="text-left rounded-lg border border-border bg-muted/30 p-3"
            onClick={() =>
              navigate(`${ROUTES.ADMIN_REPORTS.path}?reportId=${summary.id}`)
            }
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-sm font-semibold text-foreground">
                {summary.name}
              </p>
              <span className="text-xs text-muted-foreground">
                {t('widgets.savedReports.rowCount', { count: summary.total })}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr>
                    {summary.columns.map((column) => (
                      <th
                        key={column.key}
                        className="pr-3 pb-1 text-left font-medium text-muted-foreground"
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map((row, index) => (
                    <tr key={`${summary.id}-${index}`}>
                      {summary.columns.map((column) => (
                        <td
                          key={column.key}
                          className="pr-3 py-0.5 text-foreground"
                        >
                          {row[column.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </button>
        ))}
      </div>
    </DashboardWidgetShell>
  );
};

export default SavedReportSummariesWidget;
