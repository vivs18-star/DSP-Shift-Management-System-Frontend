import { useMemo } from 'react';

import { ROUTES } from '@constant/routesPath';
import { hasUnreadInboundMessage } from '@features/admin/ActionCenter/utils/chatParticipants';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import type { MyChatsPageResponse } from '@/api/chat';
import {
  flattenInfiniteChatPages,
  useInfiniteMyChats
} from '@/hooks/useMyChats';

import { dspDashboardTokens } from '../utils/dashboardTokens';

import DashboardBottomRowCard from './DashboardBottomRowCard';

import type { InfiniteData } from '@tanstack/react-query';

type QuickActionId = 'addShift' | 'actionCenter' | 'chat' | 'forms';

type QuickAction = {
  id: QuickActionId;
  title: string;
  subtitle: string;
  icon: IconNameType;
  path: string;
  tileClass: string;
  iconTileClass: string;
  iconClass: string;
  titleClass: string;
  subtitleClass?: string;
};

const tokens = dspDashboardTokens;

const QUICK_ACTION_TITLE_KEYS = {
  addShift: 'dashboard.quickActions.addNewShift',
  actionCenter: 'dashboard.quickActions.actionCenter',
  chat: 'dashboard.quickActions.chat',
  forms: 'dashboard.quickActions.forms'
} as const;

const baseActions: Omit<QuickAction, 'title' | 'subtitle' | 'subtitleClass'>[] =
  [
    {
      id: 'addShift',
      icon: 'calendaroutline',
      path: ROUTES.NEW_SHIFT.path,
      tileClass: clsx(tokens.quickActionTileBase, tokens.quickActionTileShift),
      iconTileClass: tokens.quickActionIconShift,
      iconClass: tokens.quickActionIconShiftColor,
      titleClass: tokens.quickActionTitleShift
    },
    {
      id: 'actionCenter',
      icon: 'alerttriangle',
      path: ROUTES.CAREGIVER_ACTION_CENTER.path,
      tileClass: clsx(tokens.quickActionTileBase, tokens.quickActionTileAlert),
      iconTileClass: tokens.quickActionIconAlert,
      iconClass: tokens.quickActionIconAlertColor,
      titleClass: tokens.quickActionTitleAlert
    },
    {
      id: 'chat',
      icon: 'messagecheck',
      path: ROUTES.CAREGIVER_MESSAGES.path,
      tileClass: clsx(
        tokens.quickActionTileBase,
        tokens.quickActionTileMessages
      ),
      iconTileClass: tokens.quickActionIconMessages,
      iconClass: tokens.quickActionIconMessagesColor,
      titleClass: tokens.quickActionTitleMessages
    },
    {
      id: 'forms',
      icon: 'filetext',
      path: ROUTES.DSP_FORMS.path,
      tileClass: clsx(tokens.quickActionTileBase, tokens.quickActionTileForms),
      iconTileClass: tokens.quickActionIconForms,
      iconClass: tokens.quickActionIconFormsColor,
      titleClass: tokens.quickActionTitleForms
    }
  ];

const DspQuickActions = () => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { openCreateShift } = useDspShiftModal();
  const { isPhoneLayout } = useResponsiveLayout();
  const userId = useAppSelector((state) => state.user.id);

  const { data: chatPagesData } = useInfiniteMyChats({
    enabled: Boolean(userId),
    pageSize: 20
  });
  const chatPages = chatPagesData as
    | InfiniteData<MyChatsPageResponse>
    | undefined;

  const unreadCount = useMemo(() => {
    const chats = flattenInfiniteChatPages(chatPages?.pages);
    return chats.filter((chat) => hasUnreadInboundMessage(chat, userId)).length;
  }, [chatPages?.pages, userId]);

  const actions: QuickAction[] = useMemo(
    () =>
      baseActions.map((action) => {
        const titleKey = QUICK_ACTION_TITLE_KEYS[action.id];

        if (action.id === 'chat') {
          return {
            ...action,
            title: t(titleKey),
            subtitle:
              unreadCount > 0
                ? t('dashboard.quickActions.unread', { count: unreadCount })
                : t('dashboard.quickActions.viewConversations'),
            subtitleClass:
              unreadCount > 0
                ? tokens.quickActionSubtitleMessagesUnread
                : tokens.quickActionSubtitleMessages
          };
        }

        const subtitleKey = {
          addShift: 'dashboard.quickActions.scheduleNewVisit',
          actionCenter: 'dashboard.quickActions.viewAlertsAndTasks',
          forms: 'dashboard.quickActions.viewAndSubmit'
        }[action.id] as string;

        return {
          ...action,
          title: t(titleKey),
          subtitle: t(subtitleKey)
        };
      }),
    [t, unreadCount]
  );

  return (
    <DashboardBottomRowCard
      compact={isPhoneLayout}
      header={
        <h3
          // className={clsx(
          //   '',
          //   isPhoneLayout
          //     ? 'text-[18px] font-semibold text-foreground mb-[16px]'
          //     : 'text-xl font-medium'
          // )}
          className="text-[18px] font-semibold text-foreground mb-[16px] md:mb-[8px] dark:text-[#ffffff]"
        >
          {t('dashboard.quickActions.title')}
        </h3>
      }
    >
      <div className="grid grid-cols-2 content-start gap-[8px] lg:grid-cols-4">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => {
              if (action.id === 'addShift') {
                openCreateShift();
                return;
              }
              navigate(action.path);
            }}
            className={clsx(
              'relative flex min-h-[93px] cursor-pointer flex-col items-center justify-center p-3.5 text-center',
              tokens.quickActionRadius,
              action.tileClass
            )}
          >
            <div
              className={clsx(
                'relative shrink-0',
                tokens.iconTileQuick,
                action.iconTileClass
              )}
            >
              <Icon
                name={action.icon}
                strokeWidth="2"
                className={clsx(
                  'icon-wrapper',
                  action.id === 'chat'
                    ? tokens.iconQuickMessage
                    : tokens.iconQuick,
                  action.iconClass
                )}
              />
            </div>
            <p
              className={clsx(
                'text-[12px] text-foreground leading-tight',
                action.id === 'chat' ? 'font-semibold' : 'font-semibold',
                action.titleClass
              )}
            >
              {action.title}
            </p>
            <p
              className={clsx(
                'mt-1 text-[10px] font-normal',
                action.subtitleClass ?? 'text-[#676767]'
              )}
            >
              {action.subtitle}
            </p>
          </button>
        ))}
      </div>
    </DashboardBottomRowCard>
  );
};

export default DspQuickActions;
