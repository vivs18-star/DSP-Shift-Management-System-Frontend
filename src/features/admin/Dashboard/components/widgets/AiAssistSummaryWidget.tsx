import { useAiAssistStats } from '@api/aiAssist';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import DashboardWidgetShell from './DashboardWidgetShell';

const AiAssistSummaryWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('AI_ASSIST');
  const { data, isLoading } = useAiAssistStats();

  if (!perm.canView) return null;

  const stats = [
    { label: t('widgets.aiAssist.queue'), value: data?.queueSize ?? 0 },
    {
      label: t('widgets.aiAssist.unresolved'),
      value: data?.unresolved ?? 0
    },
    {
      label: t('widgets.aiAssist.openIncidents'),
      value: data?.openIncidents ?? 0
    },
    {
      label: t('widgets.aiAssist.critical'),
      value: data?.criticalIncidents ?? 0
    }
  ];

  const hasActivity = stats.some((stat) => Number(stat.value) > 0);

  return (
    <DashboardWidgetShell
      icon="✨"
      title={t('widgets.aiAssist.title')}
      subtitle={t('widgets.aiAssist.subtitle')}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_AI_ASSIST.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && !hasActivity}
      emptyLabel={t('widgets.aiAssist.empty')}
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

export default AiAssistSummaryWidget;
