import { useMemo } from 'react';

import { useEventsCalendar } from '@api/events';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import DashboardWidgetShell from './DashboardWidgetShell';

const UpcomingEventsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('EVENTS');

  const range = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 14);
    return {
      start: start.toISOString(),
      end: end.toISOString()
    };
  }, []);

  const { data, isLoading } = useEventsCalendar({
    ...range,
    enabled: perm.canView
  });

  const upcoming = useMemo(() => {
    const now = Date.now();
    return (data ?? [])
      .filter((event) => new Date(event.startsAt).getTime() >= now)
      .sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      )
      .slice(0, 5);
  }, [data]);

  if (!perm.canView) return null;

  return (
    <DashboardWidgetShell
      icon="📅"
      title={t('widgets.events.title')}
      subtitle={t('widgets.events.subtitle')}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_EVENTS.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && upcoming.length === 0}
      emptyLabel={t('widgets.events.empty')}
    >
      <ul className="space-y-2">
        {upcoming.map((event) => (
          <li
            key={`${event.id}-${event.occurrenceDate}`}
            className="rounded-lg border border-border px-3 py-2"
          >
            <p className="text-sm font-medium text-foreground">{event.title}</p>
            <p className="text-xs text-muted-foreground">
              {event.isAllDay
                ? t('widgets.events.allDay')
                : formatDateTime12Hour(event.startsAt)}
              {event.location ? ` · ${event.location}` : ''}
            </p>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default UpcomingEventsWidget;
