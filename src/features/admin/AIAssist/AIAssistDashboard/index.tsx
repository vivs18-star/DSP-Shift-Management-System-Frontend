import { useAiAssistActivity, useAiAssistStats } from '@api/aiAssist';
import { Icon } from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useTranslation } from 'react-i18next';

import { ActivityItem } from './components/ActivityItem';
import { QuickActionCard } from './components/QuickActionCard';
import { StatsCard } from './components/StatsCard';

interface AIAssistDashboardProps {
  onViewQueue: () => void;
  onViewActivityLog: () => void;
  onViewIncidents: () => void;
}

const defaultStats = {
  generatedToday: 0,
  accepted: 0,
  edited: 0,
  rejected: 0,
  unresolved: 0,
  queueSize: 0,
  openIncidents: 0
};

export const AIAssistDashboard = ({
  onViewQueue,
  onViewActivityLog,
  onViewIncidents
}: AIAssistDashboardProps) => {
  const { t } = useTranslation('aiAssist');
  const { data: stats = defaultStats, isLoading: statsLoading } =
    useAiAssistStats();
  const { data: activityData, isLoading: activityLoading } =
    useAiAssistActivity(1, 5);

  const recentActivity = activityData?.items ?? [];

  if (statsLoading) {
    return <SectionLoader className="relative min-h-[40vh]" />;
  }

  return (
    <div className="mx-auto flex w-full flex-col gap-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Icon name="aiassist" className="w-6 h-6 text-cyan-600" />
          <h2 className="text-2xl text-foreground">{t('dashboard.title')}</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('dashboard.subtitle')}
        </p>
      </div>

      <div className="bg-cyan-50 border-2 border-cyan-300 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-cyan-100 rounded-full flex items-center justify-center shrink-0">
            <Icon name="aiassist" className="text-cyan-600" />
          </div>
          <div>
            <h3 className="text-sm text-cyan-900 font-medium mb-1">
              {t('dashboard.bannerTitle')}
            </h3>
            <p className="text-xs text-cyan-800">{t('dashboard.bannerText')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatsCard
          icon="aiassist"
          iconBgClass="bg-cyan-100"
          iconColorClass="text-cyan-600"
          value={stats.generatedToday}
          label={t('stats.generatedToday')}
        />
        <StatsCard
          icon="circlecheck"
          iconBgClass="bg-green-100"
          iconColorClass="text-green-600"
          value={stats.accepted}
          label={t('stats.accepted')}
        />
        <StatsCard
          icon="editdash"
          iconBgClass="bg-blue-100"
          iconColorClass="text-blue-600"
          value={stats.edited}
          label={t('stats.edited')}
        />
        <StatsCard
          icon="crossround"
          iconBgClass="bg-red-100"
          iconColorClass="text-red-600"
          value={stats.rejected}
          label={t('stats.rejected')}
        />
        <StatsCard
          icon="attention"
          iconBgClass="bg-orange-100"
          iconColorClass="text-orange-600"
          value={stats.unresolved}
          label={t('stats.unresolved')}
        />
        <StatsCard
          icon="timer"
          iconBgClass="bg-purple-100"
          iconColorClass="text-purple-600"
          value={stats.queueSize}
          label={t('stats.reviewQueue')}
        />
      </div>

      <div className="bg-card border border-border rounded-lg p-6">
        <h3 className="text-base text-foreground mb-4">
          {t('quickActions.title')}
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <QuickActionCard
            icon="timer"
            iconBgClass="bg-purple-100"
            iconColorClass="text-purple-600"
            title={t('quickActions.reviewQueue')}
            subtitle={t('quickActions.pendingItems', {
              count: stats.queueSize
            })}
            onClick={onViewQueue}
          />
          <QuickActionCard
            icon="alerttriangle"
            iconBgClass="bg-orange-100"
            iconColorClass="text-orange-600"
            title={t('quickActions.incidentAlerts')}
            subtitle={t('quickActions.openIncidents', {
              count: stats.openIncidents
            })}
            onClick={onViewIncidents}
          />
          <QuickActionCard
            icon="timer"
            iconBgClass="bg-blue-100"
            iconColorClass="text-blue-600"
            title={t('quickActions.activityLog')}
            subtitle={t('quickActions.viewHistory')}
            onClick={onViewActivityLog}
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-6">
        <h3 className="text-base text-foreground mb-4">
          {t('recentActivity.title')}
        </h3>
        {activityLoading ? (
          <SectionLoader className="relative min-h-[120px]" />
        ) : recentActivity.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('recentActivity.empty')}
          </p>
        ) : (
          <div className="space-y-3">
            {recentActivity.map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
