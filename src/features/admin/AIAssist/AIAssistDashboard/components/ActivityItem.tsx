import { Icon, type IconNameType } from '@lib/Common/Icon';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import type { ActivityItemData } from '../../types';

interface ActivityItemProps {
  activity: ActivityItemData;
}

export const ActivityItem = ({ activity }: ActivityItemProps) => {
  const { t } = useTranslation('aiAssist');

  const statusConfig: Record<
    string,
    {
      dot: boolean;
      dotColor?: string;
      icon?: IconNameType;
      iconColor?: string;
      badge?: { text: string; className: string } | null;
    }
  > = {
    pending: {
      dot: true,
      dotColor: 'bg-orange-500',
      badge: {
        text: t('activityBadges.pending'),
        className: 'bg-orange-100 text-orange-800'
      }
    },
    accepted: {
      dot: false,
      icon: 'circlecheck',
      iconColor: 'text-green-600',
      badge: null
    },
    edited: {
      dot: false,
      icon: 'editdash',
      iconColor: 'text-blue-600',
      badge: null
    },
    rejected: {
      dot: false,
      icon: 'crossround',
      iconColor: 'text-red-600',
      badge: null
    },
    escalated: {
      dot: true,
      dotColor: 'bg-red-500',
      badge: {
        text: t('activityBadges.escalated'),
        className: 'bg-red-100 text-red-800'
      }
    },
    assigned: {
      dot: true,
      dotColor: 'bg-blue-500',
      badge: {
        text: t('activityBadges.assigned'),
        className: 'bg-blue-100 text-blue-800'
      }
    }
  };

  const fallbackConfig: (typeof statusConfig)[string] = {
    dot: false,
    badge: null
  };

  const config = statusConfig[activity.status] ?? fallbackConfig;

  return (
    <div className="flex items-center justify-between rounded-lg border border-border p-3 hover:bg-muted/20">
      <div className="flex items-center gap-3">
        {config.dot && (
          <div
            className={clsx(
              'h-2 w-2 animate-pulse rounded-full',
              config.dotColor
            )}
          />
        )}
        {config.icon && (
          <Icon
            name={config.icon}
            className={clsx('h-4 w-4', config.iconColor)}
          />
        )}
        <div>
          <div className="text-sm text-foreground">{activity.message}</div>
          <div className="text-xs text-muted-foreground">
            {activity.timestamp}
          </div>
        </div>
      </div>
      {config.badge && (
        <span
          className={clsx(
            'rounded-full px-2 py-1 text-xs',
            config.badge.className
          )}
        >
          {config.badge.text}
        </span>
      )}
    </div>
  );
};
