import { useMemo } from 'react';

import { useGetEmailAlerts } from '@api/emailAlert';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import DashboardWidgetShell from './DashboardWidgetShell';

import type { EmailAlertDTO } from '@api/types/emailAlert.dto';

const EmailAlertsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('EMAIL_ALERTS');
  const { data, isLoading } = useGetEmailAlerts({ page: 1, limit: 20 });

  const rows = (data?.rows ?? []) as EmailAlertDTO[];
  const activeCount = useMemo(
    () => rows.filter((row) => row.isActive).length,
    [rows]
  );
  const recent = rows.slice(0, 5);

  if (!perm.canView) return null;

  return (
    <DashboardWidgetShell
      icon="📧"
      title={t('widgets.emailAlerts.title')}
      subtitle={t('widgets.emailAlerts.subtitle', {
        active: activeCount,
        total: data?.total ?? rows.length
      })}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_EMAIL_ALERT_SYSTEM.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && rows.length === 0}
      emptyLabel={t('widgets.emailAlerts.empty')}
    >
      <ul className="space-y-2">
        {recent.map((alert) => (
          <li
            key={alert.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {alert.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {alert.lastExecutedAt
                  ? formatDateTime12Hour(alert.lastExecutedAt)
                  : t('widgets.emailAlerts.neverRun')}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                alert.isActive
                  ? 'bg-green-100 text-green-800'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {alert.isActive
                ? t('widgets.emailAlerts.active')
                : t('widgets.emailAlerts.inactive')}
            </span>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default EmailAlertsWidget;
