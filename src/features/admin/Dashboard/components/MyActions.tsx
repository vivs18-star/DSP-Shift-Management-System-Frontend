import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import UsersModal from '@components/UsersModal';
import { ROUTES } from '@constant/routesPath';
import {
  flattenInfiniteActionItems,
  useAcknowledgeActionItem,
  useInfiniteActionItems
} from '@features/admin/ActionCenter/api/hooks';
import ActionItemModal from '@features/admin/ActionCenter/components/ActionItemModal';
import ChatMessageCard from '@features/admin/ActionCenter/components/ChatMessageCard';
import DspNewMessageModal from '@features/admin/ActionCenter/components/DspNewMessageModal';
import {
  getActionItemTypeBadgeClass,
  getActionItemTypeLabel
} from '@features/admin/ActionCenter/utils/actionItemDisplay';
import { getBlackoutExceptionResolveToken } from '@features/admin/ActionCenter/utils/blackoutExceptionFlow';
import { fetchMyChatThreadById } from '@features/admin/ActionCenter/utils/chatInboxList';
import { hasUnreadInboundMessage } from '@features/admin/ActionCenter/utils/chatParticipants';
import { markThreadReadInBackground } from '@features/admin/ActionCenter/utils/myChatsCache';
import {
  canShowShiftDetails,
  getShiftModalParamsFromTask,
  isShiftSourceReviewAlert
} from '@features/admin/ActionCenter/utils/shiftEscalationFlow';
import {
  buildShiftReviewFocusFromActionItem,
  type ShiftReviewFocus
} from '@features/admin/ActionCenter/utils/shiftReviewFocus';
import {
  buildDashboardFeed,
  type DashboardFeedItem
} from '@features/admin/Dashboard/utils/dashboardFeed';
import CompletedShiftsModal from '@features/admin/Users/CompletedShiftsModal';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { toast } from '@lib/Common/Toast/toast';
import { useAppSelector } from '@redux/hooks';
import {
  useQuery,
  useQueryClient,
  type InfiniteData
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { type ChatThreadResponse, type MyChatsPageResponse } from '@/api/chat';
import {
  userRepository,
  type DspChatAdminContact
} from '@/api/repositories/user';
import { formatDateShort } from '@/helper/dateUtils';
import {
  flattenInfiniteChatPages,
  useInfiniteMyChats
} from '@/hooks/useMyChats';

import type { ActionItem } from '@features/admin/ActionCenter/api/types';
import type { ActionCenterNavigationState } from '@features/admin/ActionCenter/utils/actionCenterNavigation';

const DASHBOARD_ACTIONS_PAGE_SIZE = 10;

function asInfinitePages<T>(data: unknown): T[] | undefined {
  if (!data || typeof data !== 'object' || !('pages' in data)) return undefined;
  const pages = (data as InfiniteData<T>).pages;
  return Array.isArray(pages) ? pages : undefined;
}

const MyActions = () => {
  const { t } = useTranslation('dashboard');
  const { t: tActionCenter } = useTranslation('actionCenter');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppSelector((state) => state.user);
  const userId = user.id;
  const roleSlug = user.role?.slug
    ? effectiveAdminPortalRoleSlug(user.role.slug)
    : '';
  const isDsp = roleSlug === USER_ROLE.DSP;

  const statusConfig: Record<string, { bg: string; label: string }> = {
    PENDING: { bg: 'bg-yellow-100 text-yellow-700', label: t('pending') },
    ACKNOWLEDGED: {
      bg: 'bg-green-100 text-green-700 dark:text-green-400',
      label: t('acknowledged')
    }
  };

  const priorityConfig: Record<string, { bg: string; label: string }> = {
    LOW: { bg: 'bg-muted text-muted-foreground', label: t('low') },
    MEDIUM: { bg: 'bg-yellow-100 text-yellow-700', label: t('medium') },
    HIGH: { bg: 'bg-red-100 text-red-700 dark:text-red-400', label: t('high') }
  };

  const canReviewShiftDetails =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;
  const listFilters = useMemo(
    () => (isDsp && userId ? { dspId: userId } : {}),
    [isDsp, userId]
  );

  const {
    data: actionPages,
    isLoading: isActionsLoading,
    isFetchingNextPage: isFetchingMoreActions,
    hasNextPage: hasNextActionPage,
    fetchNextPage: fetchNextActionPage
  } = useInfiniteActionItems(listFilters, {
    enabled: isDsp ? Boolean(userId) : true,
    pageSize: DASHBOARD_ACTIONS_PAGE_SIZE
  });

  const {
    data: chatPages,
    isLoading: isChatsLoading,
    isFetchingNextPage: isFetchingMoreChats,
    hasNextPage: hasNextChatPage,
    fetchNextPage: fetchNextChatPage
  } = useInfiniteMyChats({
    enabled: isDsp ? Boolean(userId) : true,
    pageSize: DASHBOARD_ACTIONS_PAGE_SIZE
  });

  const actions = useMemo(
    () => flattenInfiniteActionItems(actionPages?.pages),
    [actionPages?.pages]
  );
  const chatPageList = asInfinitePages<MyChatsPageResponse>(chatPages);
  const chats = useMemo(
    () => flattenInfiniteChatPages(chatPageList),
    [chatPageList]
  );
  const feedItems = useMemo(
    () => buildDashboardFeed(actions, chats),
    [actions, chats]
  );

  const totalAlerts = actionPages?.pages?.[0]?.total ?? actions.length;
  const totalMessages = chatPageList?.[0]?.meta?.total ?? chats.length;
  const alertPendingCount = actions.filter(
    (action) => action.status === 'PENDING'
  ).length;
  const unreadMessageCount = useMemo(
    () => chats.filter((chat) => hasUnreadInboundMessage(chat, userId)).length,
    [chats, userId]
  );
  const urgentCount = actions.filter(
    (action) => action.priority === 'HIGH' && action.status === 'PENDING'
  ).length;

  const isLoading = isActionsLoading || isChatsLoading;
  const isFetchingNextPage = isFetchingMoreActions || isFetchingMoreChats;
  const hasNextPage = Boolean(hasNextActionPage || hasNextChatPage);
  const { mutate: acknowledge, isPending: isAcknowledging } =
    useAcknowledgeActionItem();

  const { data: dspChatAdmin, isFetched: isAdminFetched } = useQuery({
    queryKey: ['user', 'my-chat-admin'],
    queryFn: async () => {
      const envelope = await userRepository.getMyChatAdmin();
      return envelope.data as DspChatAdminContact;
    },
    enabled: isDsp && Boolean(userId),
    staleTime: 60_000,
    retry: false
  });

  const adminId = dspChatAdmin?.id;

  const dspNewChatCheckLoading = isDsp && !isAdminFetched;

  const showDspNewChatButton =
    isDsp && Boolean(adminId) && chats.length === 0 && !isChatsLoading;

  /** Single loader for DSP: action list + admin/thread check (no second spinner in header). */
  const showUnifiedLoader = isDsp
    ? dspNewChatCheckLoading || isLoading
    : isLoading;

  const [selectedItem, setSelectedItem] = useState<ActionItem | null>(null);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [shiftModalDsp, setShiftModalDsp] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [initialShiftId, setInitialShiftId] = useState<string | null>(null);
  const [shiftReviewFocus, setShiftReviewFocus] =
    useState<ShiftReviewFocus | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage || isLoading || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (hasNextActionPage) void fetchNextActionPage();
          if (hasNextChatPage) void fetchNextChatPage();
        }
      },
      { root: null, rootMargin: '120px 0px', threshold: 0.1 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [
    hasNextPage,
    hasNextActionPage,
    hasNextChatPage,
    isLoading,
    isFetchingNextPage,
    fetchNextActionPage,
    fetchNextChatPage,
    feedItems.length
  ]);

  const handleAcknowledge = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    acknowledge(id);
  };

  const openShiftDetailsModal = (actionItem: ActionItem) => {
    const params = getShiftModalParamsFromTask(actionItem);
    if (!params) {
      toast.error(tActionCenter('toast.shiftDetailsMissing'));
      return;
    }
    setSelectedItem(null);
    setShiftReviewFocus(buildShiftReviewFocusFromActionItem(actionItem));
    setShiftModalDsp({ id: params.dspId, name: params.dspName });
    setInitialShiftId(params.visitId);
  };

  const handleShowShiftDetails = (
    e: React.MouseEvent,
    actionItem: ActionItem
  ) => {
    e.stopPropagation();
    openShiftDetailsModal(actionItem);
  };

  const handleViewAll = () => {
    if (isDsp) {
      navigate(ROUTES.CAREGIVER_ACTION_CENTER.path);
    } else {
      navigate(ROUTES.ADMIN_ACTION_CENTER.path);
    }
  };

  const handleChatReply = useCallback(
    (chat: ChatThreadResponse) => {
      const targetPath = isDsp
        ? ROUTES.CAREGIVER_MESSAGES.path
        : ROUTES.ADMIN_CHAT.path;

      navigate(targetPath, {
        state: { openChat: chat } satisfies ActionCenterNavigationState
      });

      markThreadReadInBackground(queryClient, chat.id, userId, {
        onError: (err) => {
          console.error('Failed to mark chat as read:', err);
        }
      });
    },
    [isDsp, navigate, queryClient, userId]
  );

  const handleOpenExistingChat = useCallback(
    async (threadId: string) => {
      setShowUsersModal(false);
      try {
        const found = await fetchMyChatThreadById(threadId);
        if (!found) return;
        await handleChatReply(found.chat);
      } catch {
        /* ignore */
      }
    },
    [handleChatReply]
  );

  const formatDate = (dateStr: string) => formatDateShort(dateStr);

  const openShiftForVisit = (visitId: string) => {
    navigate(
      ROUTES.EDIT_VISIT.navigatePath?.(visitId) ?? `/dsp/edit-shift/${visitId}`
    );
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-bold">{t('myActions')}</h3>
          <div className="flex items-center gap-2">
            {isDsp && (
              <>
                {!dspNewChatCheckLoading && showDspNewChatButton && (
                  <button
                    onClick={() => setShowUsersModal(true)}
                    className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-1"
                    type="button"
                  >
                    <Icon
                      name="workflow"
                      className="icon-wrapper w-3.5 h-3.5 text-white"
                    />
                    {t('newChat')}
                  </button>
                )}
                <button
                  onClick={() => navigate(ROUTES.CAREGIVER_MESSAGES.path)}
                  className="text-sm bg-green-600 text-white px-3 py-1.5 rounded-md hover:bg-green-700 transition-colors flex items-center gap-1"
                  type="button"
                >
                  <Icon
                    name="users"
                    className="icon-wrapper w-3.5 h-3.5 text-white"
                  />
                  {t('viewChat')}
                </button>
              </>
            )}
            <button
              onClick={handleViewAll}
              className="cursor-pointer text-sm text-primary dark:text-white hover:underline flex items-center gap-1"
              type="button"
            >
              {t('viewAll')}
              <Icon
                name="nextarrow"
                className="icon-wrapper w-3.5 h-3.5 text-primary dark:text-white"
              />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
          <span>
            {t('alertsPending', { count: alertPendingCount })}
            {unreadMessageCount > 0
              ? ` · ${t('unreadMessages', { count: unreadMessageCount })}`
              : totalMessages > 0
                ? ` · ${t('messages', { count: totalMessages })}`
                : ''}
          </span>
          {(totalAlerts > actions.length || totalMessages > chats.length) && (
            <span>
              {t('showingItems', {
                shown: feedItems.length,
                total: totalAlerts + totalMessages
              })}
            </span>
          )}
          {urgentCount > 0 && (
            <span className="text-warning">
              {t('urgent', { count: urgentCount })}
            </span>
          )}
        </div>
      </div>

      {showUnifiedLoader ? (
        <div className="p-8 text-center">
          <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {isDsp && dspNewChatCheckLoading && !isLoading
              ? t('loading')
              : t('loadingActions')}
          </p>
        </div>
      ) : feedItems.length === 0 ? (
        <div className="p-8 text-center">
          <Icon
            name="validcheck"
            className="icon-wrapper w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50"
          />
          <p className="text-muted-foreground">{t('noActionsYet')}</p>
        </div>
      ) : (
        <div className="divide-y divide-border max-h-[500px] overflow-y-auto">
          {feedItems.map((item: DashboardFeedItem) => {
            if (item.kind === 'message') {
              return (
                <ChatMessageCard
                  key={item.id}
                  chat={item.chat}
                  onChatClick={handleChatReply}
                  variant="list"
                />
              );
            }

            const actionItem = item.action;
            const statusConf =
              statusConfig[actionItem.status] ?? statusConfig.PENDING;
            const priorityConf = priorityConfig[actionItem.priority];
            const typeLabel = getActionItemTypeLabel(actionItem);
            const typeBadgeClass = getActionItemTypeBadgeClass(actionItem);

            return (
              <div
                key={item.id}
                className="p-4 hover:bg-muted/50 cursor-pointer transition-colors group"
                onClick={() => setSelectedItem(actionItem)}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    <Icon
                      name="alerttriangle"
                      className="icon-wrapper w-4 h-4 text-orange-500"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${typeBadgeClass}`}
                      >
                        {typeLabel}
                      </span>
                      {priorityConf && (
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${priorityConf.bg}`}
                        >
                          {priorityConf.label}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${statusConf.bg}`}
                      >
                        {statusConf.label}
                      </span>
                    </div>
                    <h4 className="font-medium text-sm mb-1 line-clamp-1">
                      {actionItem.title}
                    </h4>
                    {actionItem.details && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mb-2">
                        {actionItem.details}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mb-2">
                      {actionItem.client && (
                        <div className="flex items-center gap-1">
                          <Icon name="users" className="icon-wrapper w-3 h-3" />
                          <span>
                            {actionItem.client.firstName}{' '}
                            {actionItem.client.lastName}
                          </span>
                        </div>
                      )}
                      {actionItem.dsp && (
                        <div className="flex items-center gap-1">
                          <Icon name="users" className="icon-wrapper w-3 h-3" />
                          <span>
                            {actionItem.dsp.firstName} {actionItem.dsp.lastName}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Icon
                          name="calendar"
                          className="icon-wrapper w-3 h-3"
                        />
                        <span>{formatDate(actionItem.createdAt)}</span>
                      </div>
                    </div>
                    {actionItem.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        {canShowShiftDetails(actionItem) &&
                        canReviewShiftDetails ? (
                          <>
                            <Button
                              variant="filled"
                              title={
                                isShiftSourceReviewAlert(actionItem)
                                  ? t('goToShift')
                                  : t('showDetails')
                              }
                              icon={
                                <Icon
                                  name="passwordvisible"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              }
                              isIconFirst
                              onClick={(e) =>
                                handleShowShiftDetails(e, actionItem)
                              }
                              className="px-3! py-1.5! text-xs! rounded-md!"
                            />
                            <Button
                              variant="filled"
                              title={t('acknowledge')}
                              icon={
                                <Icon
                                  name="validcheck"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              }
                              isIconFirst
                              isDisabled={isAcknowledging}
                              isLoading={isAcknowledging}
                              onClick={(e) =>
                                handleAcknowledge(e, actionItem.id)
                              }
                              className="px-3! py-1.5! text-xs! rounded-md!"
                            />
                          </>
                        ) : actionItem.alertType === 'SHIFT_TIME_OVERLAP' &&
                          actionItem.visitId ? (
                          <Button
                            variant="filled"
                            title={t('openShift')}
                            onClick={(e) => {
                              e.stopPropagation();
                              openShiftForVisit(actionItem.visitId!);
                            }}
                            className="px-3! py-1.5! text-xs! rounded-md!"
                          />
                        ) : isDsp ? (
                          <Button
                            variant="filled"
                            title={t('view')}
                            icon={
                              <Icon
                                name="passwordvisible"
                                className="icon-wrapper w-3.5 h-3.5"
                              />
                            }
                            isIconFirst
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItem(actionItem);
                            }}
                            className="px-3! py-1.5! text-xs! rounded-md!"
                          />
                        ) : (
                          <Button
                            variant="filled"
                            title={t('acknowledge')}
                            icon={
                              <Icon
                                name="validcheck"
                                className="icon-wrapper w-3.5 h-3.5"
                              />
                            }
                            isIconFirst
                            isDisabled={isAcknowledging}
                            isLoading={isAcknowledging}
                            onClick={(e) => handleAcknowledge(e, actionItem.id)}
                            className="px-3! py-1.5! text-xs! rounded-md!"
                          />
                        )}
                      </div>
                    )}
                  </div>
                  <Icon
                    name="nextarrow"
                    className="icon-wrapper w-4 h-4 text-muted-foreground flex-shrink-0 group-hover:text-foreground transition-colors"
                  />
                </div>
              </div>
            );
          })}
          {hasNextPage && (
            <div
              ref={loadMoreRef}
              className="flex min-h-12 items-center justify-center px-4 py-3"
            >
              {isFetchingNextPage ? (
                <span className="text-sm text-muted-foreground">
                  {t('loadingMoreActions')}
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {t('scrollForMore')}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <ActionItemModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onAcknowledge={(id) => {
          acknowledge(id);
          setSelectedItem(null);
        }}
        onShowShiftDetails={
          canReviewShiftDetails ? openShiftDetailsModal : undefined
        }
        onReviewBlackoutException={(item) => {
          const token = getBlackoutExceptionResolveToken(item);
          if (token && ROUTES.BLACKOUT_EXCEPTION_RESOLVE.navigatePath) {
            navigate(ROUTES.BLACKOUT_EXCEPTION_RESOLVE.navigatePath(token));
            return;
          }
          navigate(ROUTES.ADMIN_BLACKOUT_TIMES.path);
        }}
        isAcknowledging={isAcknowledging}
        readOnly={isDsp}
      />

      {shiftModalDsp && (
        <CompletedShiftsModal
          isOpen={!!shiftModalDsp}
          onClose={() => {
            setShiftModalDsp(null);
            setInitialShiftId(null);
            setShiftReviewFocus(null);
          }}
          dspId={shiftModalDsp.id}
          dspName={shiftModalDsp.name}
          initialShiftId={initialShiftId}
          shiftReviewFocus={shiftReviewFocus}
        />
      )}

      {/* DSP: new message modal; others: pick users then confirm */}
      {isDsp ? (
        <DspNewMessageModal
          isOpen={showUsersModal}
          onClose={() => setShowUsersModal(false)}
        />
      ) : (
        <UsersModal
          isOpen={showUsersModal}
          onClose={() => setShowUsersModal(false)}
          onOpenExistingChat={(threadId) => {
            void handleOpenExistingChat(threadId);
          }}
        />
      )}
    </div>
  );
};

export default MyActions;
