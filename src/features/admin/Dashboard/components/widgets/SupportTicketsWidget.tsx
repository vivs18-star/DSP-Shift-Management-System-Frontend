import { useSupportTicketsList } from '@api/supportTickets';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateShort } from '@/helper/dateUtils';

import DashboardWidgetShell from './DashboardWidgetShell';

const SupportTicketsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('SUPPORT_TICKETS');
  const { data, isLoading } = useSupportTicketsList({
    status: 'OPEN',
    page: 1,
    limit: 5,
    sortBy: 'updatedAt',
    sortOrder: 'DESC'
  });

  if (!perm.canView) return null;

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <DashboardWidgetShell
      icon="🎫"
      title={t('widgets.supportTickets.title')}
      subtitle={t('widgets.supportTickets.subtitle', { count: total })}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_SUPPORT_TICKETS.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && total === 0}
      emptyLabel={t('widgets.supportTickets.empty')}
    >
      <ul className="space-y-2">
        {items.map((ticket) => (
          <li
            key={ticket.id}
            className="rounded-lg border border-border px-3 py-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  #{ticket.ticketNumber} · {ticket.subject}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ticket.priority} · {formatDateShort(ticket.updatedAt)}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                {ticket.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default SupportTicketsWidget;
