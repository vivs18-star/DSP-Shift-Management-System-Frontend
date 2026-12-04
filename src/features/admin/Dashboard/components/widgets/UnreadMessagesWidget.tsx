import { useMemo } from 'react';

import { ROUTES } from '@constant/routesPath';
import { hasUnreadInboundMessage } from '@features/admin/ActionCenter/utils/chatParticipants';
import usePermission from '@hooks/usePermission';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';
import {
  flattenInfiniteChatPages,
  useInfiniteMyChats
} from '@/hooks/useMyChats';
import { useUnreadChatCount } from '@/hooks/useUnreadChatCount';

import DashboardWidgetShell from './DashboardWidgetShell';

const UnreadMessagesWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('MESSAGES');
  const userId = useAppSelector((state) => state.user.id);
  const unreadCount = useUnreadChatCount({ enabled: perm.canView });
  const { data, isLoading } = useInfiniteMyChats({
    enabled: perm.canView,
    pageSize: 20,
    archived: false
  });

  const unreadThreads = useMemo(() => {
    const chats = flattenInfiniteChatPages(data?.pages);
    return chats
      .filter((chat) => hasUnreadInboundMessage(chat, userId))
      .slice(0, 5);
  }, [data?.pages, userId]);

  if (!perm.canView) return null;

  return (
    <DashboardWidgetShell
      icon="💬"
      title={t('widgets.messages.title')}
      subtitle={t('widgets.messages.subtitle', { count: unreadCount })}
      viewAllLabel={t('viewAll')}
      onViewAll={() => navigate(ROUTES.ADMIN_CHAT.path)}
      isLoading={isLoading}
      loadingLabel={t('loading')}
      isEmpty={!isLoading && unreadCount === 0}
      emptyLabel={t('widgets.messages.empty')}
    >
      <ul className="space-y-2">
        {unreadThreads.map((chat) => (
          <li
            key={chat.id}
            className="rounded-lg border border-border px-3 py-2"
          >
            <p className="truncate text-sm font-medium text-foreground">
              {chat.title || t('widgets.messages.untitled')}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {chat.lastMessagePreview || t('widgets.messages.noPreview')}
              {chat.lastMessageAt
                ? ` · ${formatDateTime12Hour(chat.lastMessageAt)}`
                : ''}
            </p>
          </li>
        ))}
      </ul>
    </DashboardWidgetShell>
  );
};

export default UnreadMessagesWidget;
