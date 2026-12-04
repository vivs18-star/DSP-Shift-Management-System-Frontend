import { useMemo, useState, useCallback, useEffect, useRef } from 'react';

import {
  useApproveBlackoutException,
  useDenyBlackoutException
} from '@api/blackoutTime';
import { useApproveMileageClaim, useRejectMileageClaim } from '@api/newShift';
import {
  useApproveClockOutTimeChange,
  useRejectClockOutTimeChange
} from '@api/timeCardAdjustment';
import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import { useDebounce } from '@hooks/useDebounce';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import {
  DspActionItemListSkeleton,
  DspConversationListSkeleton
} from '@lib/Common/Skeleton';
import TextArea from '@lib/Common/Textarea';
import { toast } from '@lib/Common/Toast/toast';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';

import {
  chatApi,
  CHAT_MESSAGE_SOCKET_EVENT,
  type ChatThreadResponse,
  type ChatParticipantResponse,
  type CreateThreadResult
} from '@/api/chat';
import {
  userRepository,
  type DspChatAdminContact
} from '@/api/repositories/user';
import UsersModal, { type ChatCreatedPayload } from '@/components/UsersModal';
import { handleAxiosError, showToast } from '@/helper';
import { useSocketListener } from '@/hooks/socket';
import { useMyChats } from '@/hooks/useMyChats';

import CompletedShiftsModal from '../Users/CompletedShiftsModal';

import {
  useActionItems,
  useAlertGroupSummary,
  useActionItem,
  useAcknowledgeActionItem,
  useCompleteActionItem,
  useVerifyTask
} from './api/hooks';
import { actionItemQueryKeyMap } from './api/query-keys';
import ActionCenterFilters, {
  TYPE_FILTER_ALL_VALUE,
  TYPE_FILTER_MESSAGE_VALUE,
  useActionCenterFilterOptions
} from './components/ActionCenterFilters';
import ActionCenterPagination from './components/ActionCenterPagination';
import ActionCenterSummaryHero from './components/ActionCenterSummaryHero';
import ActionCenterTabs, {
  type ActionCenterTabId
} from './components/ActionCenterTabs';
import ActionItemCard, { DisplayRowType } from './components/ActionItemCard';
import ActionItemModal from './components/ActionItemModal';
import AlertTypeGroupsTable from './components/AlertTypeGroupsTable';
import ChatDetailPage from './components/ChatDetailPage';
import ChatMessageCard from './components/ChatMessageCard';
import DspNewMessageModal from './components/DspNewMessageModal';
import TaskVerificationModal from './components/TaskVerificationModal';
import { buildActionCenterFeed } from './utils/actionCenterFeed';
import { actionCenterTokens } from './utils/actionCenterTokens';
import {
  buildAlertGroupSummaries,
  type AlertDisplayGroup
} from './utils/alertDisplayGroups';
import { getBlackoutExceptionRequestId } from './utils/blackoutExceptionFlow';
import {
  getRenewalTemplateId,
  navigateToRenewCarePlan
} from './utils/carePlanRenewalFlow';
import {
  fetchMyChatThreadById,
  filterChatsBySearch,
  resolveChatThreadById
} from './utils/chatInboxList';
import { hasUnreadInboundMessage } from './utils/chatParticipants';
import { collapseDirectPeerInbox } from './utils/chatPeerInbox';
import { getClockoutTimeChangeRequestId } from './utils/clockoutTimeChangeFlow';
import { getMileageClaimVisitId } from './utils/mileageClaimFlow';
import { markThreadReadInBackground } from './utils/myChatsCache';
import { ACTION_ITEM_QUERY_PARAM } from './utils/paths';
import {
  getShiftModalParamsFromTask,
  shouldOpenShiftDetailsDirectlyFromDeepLink
} from './utils/shiftEscalationFlow';
import {
  buildShiftReviewFocusFromActionItem,
  type ShiftReviewFocus
} from './utils/shiftReviewFocus';

import type {
  ActionItem,
  ActionItemPriority,
  ActionItemStatus,
  ActionItemType,
  ListActionItemsFilters
} from './api/types';
import type { ActionCenterNavigationState } from './utils/actionCenterNavigation';
import type { eXPRESMileageClassification } from '@api/types/visits.dto';
import type { OptionTypeGlobal } from '@lib/Common/Select';

const DEFAULT_PAGE_SIZE = 8;

/** Skeleton block for message list + DSP admin/thread check. */
function MessageViewLoadingBlock() {
  return (
    <div className="rounded-14px border border-border bg-card p-4">
      <DspConversationListSkeleton count={6} />
    </div>
  );
}

// function startOfDay(d: Date): number {
function startOfDayDate(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDayDate(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function parsePickerDate(value: Date | string): Date | null {
  if (value === '' || value == null) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseScopedFilter(
  value: string
): { type: string; name: string } | null {
  if (value === 'all') return null;
  const [type, ...rest] = value.split(':');
  const name = rest.join(':').trim();
  if (!type || !name) return null;
  return { type, name };
}

function mapTypeFilterToServer(val: string): ActionItemType | undefined {
  if (val === 'alert') return 'ALERT';
  if (val === 'task') return 'TASK';
  return undefined;
}

function mapStatusFilterToServer(val: string): ActionItemStatus | undefined {
  const map: Record<string, ActionItemStatus> = {
    pending: 'PENDING',
    acknowledged: 'ACKNOWLEDGED',
    completed: 'COMPLETED',
    open: 'OPEN',
    in_progress: 'IN_PROGRESS',
    dsp_completed: 'DSP_COMPLETED',
    pending_verification: 'PENDING_VERIFICATION',
    approved: 'APPROVED',
    rejected: 'REJECTED',
    reopened: 'REOPENED'
  };
  return map[val] || undefined;
}

function mapPriorityFilterToServer(
  val: string
): ActionItemPriority | undefined {
  const upper = val.toUpperCase();
  if (upper === 'URGENT') return 'HIGH';
  if (['LOW', 'MEDIUM', 'HIGH'].includes(upper))
    return upper as ActionItemPriority;
  return undefined;
}

function getItemDisplayType(item: ActionItem | null): DisplayRowType {
  if (!item) return 'alert';
  if (item.alertType === 'GEOFENCE_SUGGESTION') return 'alert';
  if (item.type === 'TASK') return 'task';
  return 'alert';
}

export type ActionCenterVariant = 'default' | 'dspMessages';

export interface ActionCenterProps {
  /** `dspMessages`: DSP portal — only org messaging (GET /chat, thread, send). */
  variant?: ActionCenterVariant;
}

const LIST_SCROLL_CLASS =
  'flex max-h-[calc(100vh-160px)] min-h-[295px] flex-col overflow-y-auto rounded-14px border border-border bg-card [scrollbar-gutter:stable] divide-y divide-border';

function resolveTabFromType(typeValue: string): ActionCenterTabId {
  if (typeValue === 'alert') return 'alert';
  if (typeValue === 'task') return 'task';
  if (typeValue === 'message') return 'message';
  return 'all';
}

const ActionCenter = ({ variant = 'default' }: ActionCenterProps) => {
  const { t } = useTranslation('actionCenter');
  const isDspMessagesPortal = variant === 'dspMessages';

  const {
    typeFilterOptions: allTypeFilterOptions,
    statusFilterOptions,
    priorityFilterOptions
  } = useActionCenterFilterOptions();

  const defaultTypeFilter = isDspMessagesPortal
    ? (allTypeFilterOptions.find(
        (o) => o.value === TYPE_FILTER_MESSAGE_VALUE
      ) ?? null)
    : (allTypeFilterOptions.find((o) => o.value === TYPE_FILTER_ALL_VALUE) ??
      null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<OptionTypeGlobal | null>(
    defaultTypeFilter
  );
  const [statusFilter, setStatusFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [priorityFilter, setPriorityFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [assignedFilter, setAssignedFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [relatedFilter, setRelatedFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [startDate, setStartDate] = useState<Date | string>('');
  const [endDate, setEndDate] = useState<Date | string>('');

  const [selectedItem, setSelectedItem] = useState<ActionItem | null>(null);
  const [itemPendingCompletion, setItemPendingCompletion] =
    useState<ActionItem | null>(null);
  const [itemPendingVerification, setItemPendingVerification] =
    useState<ActionItem | null>(null);
  const [selectedChat, setSelectedChat] = useState<ChatThreadResponse | null>(
    null
  );
  const [isUsersModalOpen, setIsUsersModalOpen] = useState(false);
  const [isDspNewMessageOpen, setIsDspNewMessageOpen] = useState(false);
  const [shiftModalDsp, setShiftModalDsp] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [initialShiftId, setInitialShiftId] = useState<string | null>(null);
  const [shiftReviewFocus, setShiftReviewFocus] =
    useState<ShiftReviewFocus | null>(null);
  const [activeTab, setActiveTab] = useState<ActionCenterTabId>(() =>
    resolveTabFromType(
      isDspMessagesPortal ? TYPE_FILTER_MESSAGE_VALUE : TYPE_FILTER_ALL_VALUE
    )
  );
  const [selectedAlertGroup, setSelectedAlertGroup] =
    useState<AlertDisplayGroup | null>(null);

  const authUser = useAppSelector(currentUser);

  /** Debounced query for GET /chat?search= (title + participant name/email server-side). */
  const [debouncedMessageSearch, setDebouncedMessageSearch] = useState('');
  const roleSlug = authUser.role?.slug
    ? effectiveAdminPortalRoleSlug(authUser.role.slug)
    : '';
  const isDsp = roleSlug === USER_ROLE.DSP;
  const { isMobileLayout } = useResponsiveLayout();
  const canDecideBlackoutException = usePermission('BLACKOUT_TIMES').canEdit;
  const canReviewShiftDetails =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;

  const { data: dspChatAdmin, isFetched: isAdminFetched } = useQuery({
    queryKey: ['user', 'my-chat-admin'],
    queryFn: async () => {
      const envelope = await userRepository.getMyChatAdmin();
      return envelope.data as DspChatAdminContact;
    },
    enabled: isDsp,
    staleTime: 60_000,
    retry: false
  });

  const dspAdminId = dspChatAdmin?.id;

  const dspNewChatCheckLoading = isDsp && !isAdminFetched;

  const typeFilterOptions = useMemo(
    () =>
      allTypeFilterOptions.filter(
        (option) => option.value !== TYPE_FILTER_MESSAGE_VALUE
      ),
    [allTypeFilterOptions]
  );

  const typeVal = (typeFilter?.value as string) ?? 'all';
  const statusVal = (statusFilter?.value as string) ?? 'all';
  const priorityVal = (priorityFilter?.value as string) ?? 'all';
  const assignedVal = (assignedFilter?.value as string) ?? 'all';
  const relatedVal = (relatedFilter?.value as string) ?? 'all';
  const debouncedSearch = useDebounce(search, 300);

  const isMessageView =
    isDspMessagesPortal || (!isDsp && typeVal === 'message');
  const isAllTypesView = !isDspMessagesPortal && typeVal === 'all';

  const shouldFetchChats = isMessageView && !selectedChat;

  useEffect(() => {
    const handleToggle = () => setShowAdvanced((v) => !v);
    window.addEventListener('action-center:toggle-filters', handleToggle);
    return () => {
      window.removeEventListener('action-center:toggle-filters', handleToggle);
    };
  }, []);

  useEffect(() => {
    if (!isMessageView) {
      setDebouncedMessageSearch('');
      return;
    }
    const t = window.setTimeout(
      () => setDebouncedMessageSearch(search.trim()),
      280
    );
    return () => window.clearTimeout(t);
  }, [search, isMessageView]);

  // const serverFilters: ListActionItemsFilters = {
  //   page,
  //   limit: pageSize,
  //   type: mapTypeFilterToServer(typeVal),
  //   status: mapStatusFilterToServer(statusVal)
  // };
  const serverType = mapTypeFilterToServer(typeVal);
  const serverStatus = mapStatusFilterToServer(statusVal);
  const serverPriority = mapPriorityFilterToServer(priorityVal);
  const unsupportedFilterActive =
    (typeVal !== 'all' && !serverType) ||
    (statusVal !== 'all' && !serverStatus) ||
    (priorityVal !== 'all' && !serverPriority);

  const serverFilters = useMemo<ListActionItemsFilters>(() => {
    const filters: ListActionItemsFilters = {
      page,
      limit: pageSize,
      sortColumn: 'createdAt',
      sortOrder: 'desc',
      type: mapTypeFilterToServer(typeVal),
      status: mapStatusFilterToServer(statusVal)
    };

    const trimmedSearch = debouncedSearch.trim();
    if (trimmedSearch) filters.search = trimmedSearch;
    if (serverType) filters.type = serverType;
    if (serverStatus) filters.status = serverStatus;
    if (serverPriority) filters.priority = serverPriority;

    const start = parsePickerDate(startDate);
    if (start) filters.startDate = startOfDayDate(start).toISOString();

    const end = parsePickerDate(endDate);
    if (end) filters.endDate = endOfDayDate(end).toISOString();

    const related = parseScopedFilter(relatedVal);
    if (related?.type === 'client' || related?.type === 'dsp') {
      filters.relatedType = related.type;
      filters.relatedName = related.name;
    }

    const assigned = parseScopedFilter(assignedVal);
    if (assigned?.type === 'user' || assigned?.type === 'group') {
      filters.assignedType = assigned.type;
      filters.assignedName = assigned.name;
    }

    if (selectedAlertGroup && typeVal === 'alert') {
      filters.alertGroup = selectedAlertGroup;
    }

    return filters;
  }, [
    page,
    pageSize,
    debouncedSearch,
    serverType,
    serverStatus,
    serverPriority,
    startDate,
    endDate,
    relatedVal,
    assignedVal,
    typeVal,
    statusVal,
    selectedAlertGroup
  ]);

  /** List/summary scope — excludes pagination and alert-group drill-down so summary does not refetch on "View alerts". */
  const actionItemListScopeFilters = useMemo((): ListActionItemsFilters => {
    const filters: ListActionItemsFilters = {
      sortColumn: 'createdAt',
      sortOrder: 'desc'
    };

    const trimmedSearch = debouncedSearch.trim();
    if (trimmedSearch) filters.search = trimmedSearch;
    if (serverStatus) filters.status = serverStatus;
    if (serverPriority) filters.priority = serverPriority;

    const start = parsePickerDate(startDate);
    if (start) filters.startDate = startOfDayDate(start).toISOString();

    const end = parsePickerDate(endDate);
    if (end) filters.endDate = endOfDayDate(end).toISOString();

    const related = parseScopedFilter(relatedVal);
    if (related?.type === 'client' || related?.type === 'dsp') {
      filters.relatedType = related.type;
      filters.relatedName = related.name;
    }

    const assigned = parseScopedFilter(assignedVal);
    if (assigned?.type === 'user' || assigned?.type === 'group') {
      filters.assignedType = assigned.type;
      filters.assignedName = assigned.name;
    }

    return filters;
  }, [
    debouncedSearch,
    serverStatus,
    serverPriority,
    startDate,
    endDate,
    relatedVal,
    assignedVal
  ]);

  const alertSummaryFilters = useMemo((): ListActionItemsFilters | null => {
    if (isDspMessagesPortal || isMessageView || activeTab !== 'alert') {
      return null;
    }
    return actionItemListScopeFilters;
  }, [
    actionItemListScopeFilters,
    activeTab,
    isDspMessagesPortal,
    isMessageView
  ]);

  const queryClient = useQueryClient();

  const statsQueriesEnabled = !isDspMessagesPortal && !selectedChat;

  const { data: pendingStats } = useActionItems(
    { limit: 1, page: 1, status: 'PENDING' },
    { enabled: statsQueriesEnabled }
  );
  const { data: highPriorityStats } = useActionItems(
    { limit: 1, page: 1, priority: 'HIGH', status: 'PENDING' },
    { enabled: statsQueriesEnabled }
  );
  /** Global total — independent of tab/list filters so hero stats never flash to 0. */
  const { data: totalActionsStats } = useActionItems(
    { limit: 1, page: 1 },
    { enabled: statsQueriesEnabled }
  );
  const { data: alertTabStats } = useActionItems(
    { limit: 1, page: 1, type: 'ALERT' },
    { enabled: statsQueriesEnabled }
  );
  const { data: taskTabStats } = useActionItems(
    { limit: 1, page: 1, type: 'TASK' },
    { enabled: statsQueriesEnabled }
  );

  const {
    data: alertSummaryData,
    isLoading: isAlertSummaryLoading,
    isFetching: isAlertSummaryFetching
  } = useAlertGroupSummary(alertSummaryFilters, {
    enabled: statsQueriesEnabled && Boolean(alertSummaryFilters)
  }) as {
    data: { rows: ActionItem[]; total: number } | null;
    isLoading: boolean;
    isFetching: boolean;
  };

  const showAlertSummaryLoading =
    isAlertSummaryLoading ||
    (isAlertSummaryFetching && !alertSummaryData?.rows?.length);

  const alertGroupSummaries = useMemo(
    () => buildAlertGroupSummaries(alertSummaryData?.rows ?? []),
    [alertSummaryData?.rows]
  );

  const { data: paginatedData, isLoading } = useActionItems(serverFilters, {
    enabled: !isDspMessagesPortal && !isMessageView,
    keepPreviousData: true
  }) as {
    data: { rows: ActionItem[]; total: number; hasMore: boolean } | null;
    isLoading: boolean;
  };

  const { data: chatsPageData, isLoading: isChatsLoading } = useMyChats(
    {
      page,
      limit: pageSize,
      search: debouncedMessageSearch
    },
    { enabled: shouldFetchChats }
  );

  useSocketListener(
    CHAT_MESSAGE_SOCKET_EVENT,
    useCallback(() => {
      if (!isMessageView) return;
      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    }, [isMessageView, queryClient])
  );

  const chatThreadsFlat = useMemo(
    () => chatsPageData?.items ?? [],
    [chatsPageData?.items]
  );

  // Filter chats based on status (unread/read) and search when in message view
  const filteredChatThreads = useMemo(() => {
    if (!isMessageView) return chatThreadsFlat;

    const authUserId = authUser?.id;
    let rows = chatThreadsFlat;

    if (authUserId) {
      // If status filter is set to 'unread', show only unread chats
      if (statusVal === 'unread') {
        rows = rows.filter((chat) => hasUnreadInboundMessage(chat, authUserId));
      } else if (statusVal === 'read') {
        rows = rows.filter(
          (chat) => !hasUnreadInboundMessage(chat, authUserId)
        );
      }
    }

    return filterChatsBySearch(rows, search, authUserId);
  }, [authUser?.id, chatThreadsFlat, isMessageView, search, statusVal]);

  const collapsedChatThreads = useMemo(
    () => collapseDirectPeerInbox(filteredChatThreads, authUser?.id),
    [authUser?.id, filteredChatThreads]
  );

  const chatServerTotal = chatsPageData?.meta?.total ?? 0;

  /** DSP portal: show New Chat when the user can message an org admin. */
  const showNewChatHeader = isDspMessagesPortal
    ? !isDsp || Boolean(dspAdminId)
    : false;

  const rawItems = useMemo(
    () => (Array.isArray(paginatedData?.rows) ? paginatedData.rows : []),
    [paginatedData?.rows]
  );
  const total = paginatedData?.total ?? 0;
  const filteredItems = useMemo(
    () => (unsupportedFilterActive ? [] : rawItems),
    [rawItems, unsupportedFilterActive]
  );

  const mergedFeedItems = useMemo(
    () =>
      buildActionCenterFeed(
        filteredItems,
        isMessageView ? collapsedChatThreads : []
      ),
    [collapsedChatThreads, filteredItems, isMessageView]
  );
  // const total = unsupportedFilterActive ? 0 : (paginatedData?.total ?? 0);
  const acknowledgeMutation = useAcknowledgeActionItem();
  const completeMutation = useCompleteActionItem();
  const approveBlackoutMutation = useApproveBlackoutException();
  const denyBlackoutMutation = useDenyBlackoutException();
  const approveMileageMutation = useApproveMileageClaim();
  const rejectMileageMutation = useRejectMileageClaim();
  const approveClockoutMutation = useApproveClockOutTimeChange();
  const rejectClockoutMutation = useRejectClockOutTimeChange();
  const [blackoutDenyTarget, setBlackoutDenyTarget] =
    useState<ActionItem | null>(null);
  const [blackoutDenialReason, setBlackoutDenialReason] = useState('');
  const [mileageDenyTarget, setMileageDenyTarget] = useState<ActionItem | null>(
    null
  );
  const [mileageRejectionReason, setMileageRejectionReason] = useState('');
  const [clockoutRejectTarget, setClockoutRejectTarget] =
    useState<ActionItem | null>(null);
  const [clockoutRejectionReason, setClockoutRejectionReason] = useState('');

  const isResolvingBlackout =
    approveBlackoutMutation.isPending || denyBlackoutMutation.isPending;
  const isResolvingMileage =
    approveMileageMutation.isPending || rejectMileageMutation.isPending;
  const isResolvingClockoutTimeChange =
    approveClockoutMutation.isPending || rejectClockoutMutation.isPending;

  const invalidateActionCenter = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [actionItemQueryKeyMap.list()[0]]
    });
  }, [queryClient]);

  const handleApproveBlackoutException = useCallback(
    async (item: ActionItem) => {
      const exceptionId = getBlackoutExceptionRequestId(item);
      if (!exceptionId) {
        showToast(t('toast.exceptionRequestNotFound'), 'ERROR');
        return;
      }
      try {
        await approveBlackoutMutation.mutateAsync(exceptionId);
        showToast(t('toast.exceptionApproved'), 'SUCCESS');
        setSelectedItem(null);
        invalidateActionCenter();
      } catch (error) {
        handleAxiosError(error);
      }
    },
    [approveBlackoutMutation, invalidateActionCenter, t]
  );

  const handleOpenBlackoutDeny = useCallback((item: ActionItem) => {
    setBlackoutDenyTarget(item);
    setBlackoutDenialReason('');
  }, []);

  const handleConfirmBlackoutDeny = useCallback(async () => {
    const exceptionId = blackoutDenyTarget
      ? getBlackoutExceptionRequestId(blackoutDenyTarget)
      : null;
    if (!exceptionId) {
      showToast(t('toast.exceptionRequestNotFound'), 'ERROR');
      return;
    }
    if (blackoutDenialReason.trim().length < 3) {
      showToast(t('toast.denialReasonRequired'), 'ERROR');
      return;
    }
    try {
      await denyBlackoutMutation.mutateAsync({
        id: exceptionId,
        denialReason: blackoutDenialReason.trim()
      });
      showToast(t('toast.exceptionDenied'), 'SUCCESS');
      setBlackoutDenyTarget(null);
      setBlackoutDenialReason('');
      setSelectedItem(null);
      invalidateActionCenter();
    } catch (error) {
      handleAxiosError(error);
    }
  }, [
    blackoutDenyTarget,
    blackoutDenialReason,
    denyBlackoutMutation,
    invalidateActionCenter,
    t
  ]);

  const handleApproveMileageClaim = useCallback(
    async (
      item: ActionItem,
      mileageClassification: eXPRESMileageClassification
    ) => {
      const visitId = getMileageClaimVisitId(item);
      if (!visitId) {
        showToast(t('toast.mileageClaimNotFound'), 'ERROR');
        return;
      }
      try {
        await approveMileageMutation.mutateAsync({
          id: visitId,
          mileageClassification
        });
        showToast(t('toast.mileageClaimApproved'), 'SUCCESS');
        setSelectedItem(null);
        invalidateActionCenter();
      } catch (error) {
        handleAxiosError(error);
      }
    },
    [approveMileageMutation, invalidateActionCenter, t]
  );

  const handleOpenMileageDeny = useCallback((item: ActionItem) => {
    setMileageDenyTarget(item);
    setMileageRejectionReason('');
  }, []);

  const handleConfirmMileageDeny = useCallback(async () => {
    const visitId = mileageDenyTarget
      ? getMileageClaimVisitId(mileageDenyTarget)
      : null;
    if (!visitId) {
      showToast(t('toast.mileageClaimNotFound'), 'ERROR');
      return;
    }
    if (mileageRejectionReason.trim().length < 3) {
      showToast(t('toast.mileageRejectionReasonRequired'), 'ERROR');
      return;
    }
    try {
      await rejectMileageMutation.mutateAsync({
        id: visitId,
        rejectionReason: mileageRejectionReason.trim()
      });
      showToast(t('toast.mileageClaimRejected'), 'SUCCESS');
      setMileageDenyTarget(null);
      setMileageRejectionReason('');
      setSelectedItem(null);
      invalidateActionCenter();
    } catch (error) {
      handleAxiosError(error);
    }
  }, [
    mileageDenyTarget,
    mileageRejectionReason,
    rejectMileageMutation,
    invalidateActionCenter,
    t
  ]);

  const handleApproveClockoutTimeChange = useCallback(
    async (item: ActionItem, approvedEndedAt: string) => {
      const requestId = getClockoutTimeChangeRequestId(item);
      if (!requestId) {
        showToast(t('toast.clockoutRequestNotFound'), 'ERROR');
        return;
      }
      try {
        await approveClockoutMutation.mutateAsync({
          id: requestId,
          approvedEndedAt
        });
        showToast(t('toast.clockoutTimeChangeApproved'), 'SUCCESS');
        setSelectedItem(null);
        invalidateActionCenter();
      } catch (error) {
        handleAxiosError(error);
      }
    },
    [approveClockoutMutation, invalidateActionCenter, t]
  );

  const handleOpenClockoutReject = useCallback((item: ActionItem) => {
    setClockoutRejectTarget(item);
    setClockoutRejectionReason('');
  }, []);

  const handleConfirmClockoutReject = useCallback(async () => {
    const requestId = clockoutRejectTarget
      ? getClockoutTimeChangeRequestId(clockoutRejectTarget)
      : null;
    if (!requestId) {
      showToast(t('toast.clockoutRequestNotFound'), 'ERROR');
      return;
    }
    if (clockoutRejectionReason.trim().length < 3) {
      showToast(t('toast.rejectionReasonRequired'), 'ERROR');
      return;
    }
    try {
      await rejectClockoutMutation.mutateAsync({
        id: requestId,
        denialReason: clockoutRejectionReason.trim()
      });
      showToast(t('toast.clockoutTimeChangeRejected'), 'SUCCESS');
      setClockoutRejectTarget(null);
      setClockoutRejectionReason('');
      setSelectedItem(null);
      invalidateActionCenter();
    } catch (error) {
      handleAxiosError(error);
    }
  }, [
    clockoutRejectTarget,
    clockoutRejectionReason,
    rejectClockoutMutation,
    invalidateActionCenter,
    t
  ]);

  const verifyMutation = useVerifyTask();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const consumedOpenChatRef = useRef<string | null>(null);
  const consumedActionItemRef = useRef<string | null>(null);

  const deepLinkActionItemId = isDspMessagesPortal
    ? null
    : searchParams.get(ACTION_ITEM_QUERY_PARAM);
  const {
    data: deepLinkActionItem,
    isError: deepLinkActionItemError,
    isFetched: deepLinkActionItemFetched
  } = useActionItem(deepLinkActionItemId, {
    enabled: Boolean(deepLinkActionItemId)
  });

  const navigateToChatPage = useCallback(
    (openChat?: ChatThreadResponse) => {
      const targetPath = isDsp
        ? ROUTES.CAREGIVER_MESSAGES.path
        : ROUTES.ADMIN_CHAT.path;
      navigate(targetPath, {
        state: openChat
          ? ({ openChat } satisfies ActionCenterNavigationState)
          : undefined
      });
    },
    [isDsp, navigate]
  );

  useEffect(() => {
    const state = location.state as ActionCenterNavigationState | null;
    const chatToOpen = state?.openChat;
    if (!chatToOpen?.id) return;
    if (consumedOpenChatRef.current === chatToOpen.id) return;

    consumedOpenChatRef.current = chatToOpen.id;
    navigate(location.pathname, { replace: true, state: {} });

    if (!isDspMessagesPortal) {
      navigateToChatPage(chatToOpen);
      return;
    }

    if (isDspMessagesPortal) {
      setSelectedChat(chatToOpen);
    }
    markThreadReadInBackground(queryClient, chatToOpen.id, authUser?.id, {
      onError: (err) => {
        console.error('Failed to mark chat as read:', err);
      }
    });
  }, [
    authUser?.id,
    location.pathname,
    location.state,
    navigate,
    queryClient,
    isDspMessagesPortal,
    navigateToChatPage
  ]);

  useEffect(() => {
    if (!deepLinkActionItemId) return;
    if (consumedActionItemRef.current === deepLinkActionItemId) return;
    if (!deepLinkActionItemFetched) return;

    const clearDeepLink = () => {
      consumedActionItemRef.current = deepLinkActionItemId;
      if (!searchParams.has(ACTION_ITEM_QUERY_PARAM)) return;
      const next = new URLSearchParams(searchParams);
      next.delete(ACTION_ITEM_QUERY_PARAM);
      setSearchParams(next, { replace: true });
    };

    if (deepLinkActionItemError || !deepLinkActionItem?.id) {
      clearDeepLink();
      toast.error(t('toast.actionItemNotFound'));
      return;
    }

    setSelectedItem(deepLinkActionItem);
    clearDeepLink();

    if (shouldOpenShiftDetailsDirectlyFromDeepLink(deepLinkActionItem)) {
      const params = getShiftModalParamsFromTask(deepLinkActionItem);
      if (params) {
        setSelectedItem(null);
        setShiftModalDsp({ id: params.dspId, name: params.dspName });
        setInitialShiftId(params.visitId);
      }
    }
  }, [
    deepLinkActionItem,
    deepLinkActionItemError,
    deepLinkActionItemFetched,
    deepLinkActionItemId,
    searchParams,
    setSearchParams,
    t
  ]);

  const handleRenewCarePlan = useCallback(
    (item: ActionItem) => {
      const templateId = getRenewalTemplateId(item);
      if (!templateId) {
        toast.error(t('toast.carePlanTemplateNotFound'));
        return;
      }
      setSelectedItem(null);
      navigateToRenewCarePlan(navigate, {
        templateId,
        actionItemId: item.id
      });
    },
    [navigate, t]
  );

  const handleShowShiftDetails = useCallback(
    (item: ActionItem) => {
      const params = getShiftModalParamsFromTask(item);
      if (!params) {
        toast.error(t('toast.shiftDetailsMissing'));
        return;
      }
      setSelectedItem(null);
      setShiftReviewFocus(buildShiftReviewFocusFromActionItem(item));
      setShiftModalDsp({ id: params.dspId, name: params.dspName });
      setInitialShiftId(params.visitId);
    },
    [t]
  );

  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    debouncedMessageSearch,
    typeVal,
    statusVal,
    priorityVal,
    assignedVal,
    relatedVal,
    startDate,
    endDate
  ]);

  const handleServerFilterChange = <T,>(
    setter: React.Dispatch<React.SetStateAction<T>>,
    value: T
  ) => {
    setter(value);
    setPage(1);
  };

  const handleClearAll = () => {
    setSearch('');
    setTypeFilter(
      allTypeFilterOptions.find((o) => o.value === TYPE_FILTER_ALL_VALUE) ??
        null
    );
    setStatusFilter(statusFilterOptions[0] ?? null);
    setPriorityFilter(priorityFilterOptions[0] ?? null);
    setAssignedFilter(null);
    setRelatedFilter(null);
    setStartDate('');
    setEndDate('');
    setActiveTab('all');
    setSelectedAlertGroup(null);
    setPage(1);
  };

  const handleTypeFilterChange = (val: OptionTypeGlobal | null) => {
    handleServerFilterChange(setTypeFilter, val);
    const nextValue = (val?.value as string) ?? 'all';
    setActiveTab(resolveTabFromType(nextValue));
    if (nextValue !== 'alert') {
      setSelectedAlertGroup(null);
    }
  };

  const handleTabChange = (tab: ActionCenterTabId) => {
    setActiveTab(tab);
    if (tab !== 'alert') {
      setSelectedAlertGroup(null);
    }
    const nextType =
      allTypeFilterOptions.find((option) => option.value === tab) ??
      allTypeFilterOptions.find((o) => o.value === TYPE_FILTER_ALL_VALUE) ??
      null;
    handleServerFilterChange(setTypeFilter, nextType);
  };

  const handleAlertGroupSelect = useCallback((group: AlertDisplayGroup) => {
    setSelectedAlertGroup((current) => (current === group ? null : group));
    setPage(1);
  }, []);

  const requestCompleteTask = (item: ActionItem) => {
    setItemPendingCompletion(item);
  };

  const confirmCompleteTask = async () => {
    if (!itemPendingCompletion) return;
    try {
      await completeMutation.mutateAsync(itemPendingCompletion.id);
      if (selectedItem?.id === itemPendingCompletion.id) {
        setSelectedItem({
          ...selectedItem,
          status: 'COMPLETED'
        });
      }
      setItemPendingCompletion(null);
    } catch {
      // Mutation wrapper already toasts; keep the confirm modal open for retry.
    }
  };

  const requestVerifyTask = (item: ActionItem) => {
    setItemPendingVerification(item);
  };

  const confirmVerifyTask = async (
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
    notes?: string
  ) => {
    if (!itemPendingVerification) return;
    try {
      await verifyMutation.mutateAsync({
        id: itemPendingVerification.id,
        decision,
        rejectionReason,
        notes
      });
      if (selectedItem?.id === itemPendingVerification.id) {
        setSelectedItem({
          ...selectedItem,
          status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
          rejectionReason:
            decision === 'REJECTED' ? (rejectionReason ?? null) : null
        });
      }
      setItemPendingVerification(null);
    } catch {
      // Mutation wrapper already toasts; keep the verify modal open for retry.
    }
  };

  const handleOpenUsersModal = () => {
    if (isDsp) {
      setIsDspNewMessageOpen(true);
    } else {
      setIsUsersModalOpen(true);
    }
  };

  const handleCloseUsersModal = () => {
    setIsUsersModalOpen(false);
  };

  const handleCloseDspNewMessage = () => {
    setIsDspNewMessageOpen(false);
  };

  /**
   * Build a minimal `ChatThreadResponse` for an immediate "open the new
   * conversation" navigation. The detail page fetches the full message list
   * via `getThreadMessages(threadId)`, so all we strictly need here is
   * `id` + `participants` + `threadType` + `title` for header rendering.
   * The chat list will reconcile from the server refetch shortly after.
   */
  const synthesizeNewChatThread = useCallback(
    (
      result: CreateThreadResult,
      selectedUsers: ChatCreatedPayload['selectedUsers'],
      conversationName: string | undefined
    ): ChatThreadResponse => {
      const splitName = (
        full: string
      ): { firstName: string; lastName: string } => {
        const trimmed = full.trim();
        if (!trimmed) return { firstName: '', lastName: '' };
        const parts = trimmed.split(/\s+/);
        const firstName = parts.shift() ?? '';
        const lastName = parts.join(' ');
        return { firstName, lastName };
      };

      const meParticipant: ChatParticipantResponse | null = authUser?.id
        ? {
            userId: authUser.id,
            user: {
              id: authUser.id,
              firstName: authUser.firstName ?? '',
              lastName: authUser.lastName ?? '',
              email: authUser.email,
              role: authUser.role
                ? {
                    id: authUser.role.id,
                    name: authUser.role.name,
                    slug: authUser.role.slug
                  }
                : undefined
            }
          }
        : null;

      const otherParticipants: ChatParticipantResponse[] = selectedUsers.map(
        (u) => {
          const { firstName, lastName } = splitName(u.name);
          return {
            userId: u.id,
            user: {
              id: u.id,
              firstName,
              lastName,
              email: u.email,
              role: u.role
                ? {
                    id: u.roleSlug ?? u.role,
                    name: u.role,
                    slug: u.roleSlug ?? u.role
                  }
                : undefined
            }
          };
        }
      );

      return {
        id: result.threadId,
        threadType: result.threadType,
        title: conversationName?.trim() || null,
        participants: meParticipant
          ? [meParticipant, ...otherParticipants]
          : otherParticipants,
        lastMessageAt: new Date().toISOString()
      };
    },
    [
      authUser?.id,
      authUser?.email,
      authUser?.firstName,
      authUser?.lastName,
      authUser?.role
    ]
  );

  const handleChatCreated = useCallback(
    async ({ result, selectedUsers, conversationName }: ChatCreatedPayload) => {
      const newChat = synthesizeNewChatThread(
        result,
        selectedUsers,
        conversationName
      );
      setIsUsersModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      navigateToChatPage(newChat);
    },
    [navigateToChatPage, queryClient, synthesizeNewChatThread]
  );

  const handleOpenExistingChat = useCallback(
    async (threadId: string) => {
      setIsUsersModalOpen(false);
      try {
        const found = await fetchMyChatThreadById(threadId);
        if (!found) return;
        try {
          await chatApi.markThreadRead(threadId);
        } catch {
          /* ignore */
        }
        await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
        navigateToChatPage(found.chat);
      } catch {
        /* ignore */
      }
    },
    [navigateToChatPage, queryClient]
  );

  const handleDspChatCreated = useCallback(
    async ({
      result,
      selectedRecipients
    }: {
      result: CreateThreadResult;
      selectedRecipients: DspChatAdminContact[];
    }) => {
      const otherParticipants: ChatParticipantResponse[] =
        selectedRecipients.map((recipient) => ({
          userId: recipient.id,
          user: {
            id: recipient.id,
            firstName: recipient.firstName ?? '',
            lastName: recipient.lastName ?? '',
            email: recipient.email,
            role: recipient.role
              ? {
                  id: recipient.role.slug,
                  name: recipient.role.name,
                  slug: recipient.role.slug
                }
              : undefined
          }
        }));

      const me: ChatParticipantResponse | null = authUser?.id
        ? {
            userId: authUser.id,
            user: {
              id: authUser.id,
              firstName: authUser.firstName ?? '',
              lastName: authUser.lastName ?? '',
              email: authUser.email,
              role: authUser.role
                ? {
                    id: authUser.role.id,
                    name: authUser.role.name,
                    slug: authUser.role.slug
                  }
                : undefined
            }
          }
        : null;

      const participants = [me, ...otherParticipants].filter(
        (p): p is ChatParticipantResponse => p !== null
      );

      setSelectedChat({
        id: result.threadId,
        threadType: result.threadType,
        title: null,
        participants,
        lastMessageAt: new Date().toISOString()
      });
      setIsDspNewMessageOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    },
    [authUser, queryClient]
  );

  const handleChatClick = (chat: ChatThreadResponse) => {
    if (!isDspMessagesPortal) {
      navigateToChatPage(chat);
    } else {
      setSelectedChat(chat);
    }
    markThreadReadInBackground(queryClient, chat.id, authUser?.id, {
      onError: (err) => {
        console.error('Failed to mark chat as read:', err);
      }
    });
  };

  const handleBackToList = () => {
    const closing = selectedChat;
    setSelectedChat(null);
    if (closing?.id) {
      markThreadReadInBackground(queryClient, closing.id, authUser?.id, {
        onError: (err) => {
          console.error('Failed to mark chat as read on close:', err);
        }
      });
    }
  };

  const handleThreadArchived = useCallback(() => {
    setSelectedChat(null);
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [queryClient]);

  const handleThreadRestored = useCallback(() => {
    setSelectedChat(null);
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [queryClient]);

  const handleSelectPeerThread = useCallback(
    async (threadId: string) => {
      if (selectedChat?.id === threadId) return;
      const resolved = await resolveChatThreadById(threadId, [
        ...chatThreadsFlat,
        ...filteredChatThreads,
        ...(selectedChat ? [selectedChat] : [])
      ]);
      if (!resolved) return;
      setSelectedChat(resolved);
      markThreadReadInBackground(queryClient, resolved.id, authUser?.id);
    },
    [
      authUser?.id,
      chatThreadsFlat,
      filteredChatThreads,
      queryClient,
      selectedChat
    ]
  );

  const displayItems = isMessageView
    ? selectedChat
      ? [selectedChat]
      : collapsedChatThreads
    : isAllTypesView
      ? mergedFeedItems
      : filteredItems;
  const displayLoading = isMessageView
    ? selectedChat
      ? false
      : (isChatsLoading && !chatsPageData) || (isDsp && dspNewChatCheckLoading)
    : isAllTypesView
      ? (isLoading && !paginatedData) || (isDsp && dspNewChatCheckLoading)
      : (isLoading && !paginatedData) || (isDsp && dspNewChatCheckLoading);
  const paginationTotal = isMessageView ? chatServerTotal : total;
  const displayTotal = isMessageView
    ? selectedChat
      ? 1
      : search.trim()
        ? collapsedChatThreads.length
        : statusVal === 'unread' || statusVal === 'read'
          ? collapsedChatThreads.length
          : chatServerTotal
    : total;

  const highPriorityCount = highPriorityStats?.total ?? 0;
  const pendingCount = pendingStats?.total ?? 0;
  const totalActionsCount = totalActionsStats?.total ?? 0;

  const summaryStats = useMemo(
    () => [
      {
        label: t('stats.highPriority'),
        value: highPriorityCount,
        icon: 'alerttriangle' as const,
        iconClass: 'stroke-error600'
      },
      {
        label: t('stats.pending'),
        value: pendingCount,
        icon: 'clock' as const,
        iconClass: 'stroke-[#E8C125]'
      },
      {
        label: t('stats.totalActions'),
        value: totalActionsCount,
        icon: 'circlecheckmark' as const,
        iconClass: 'stroke-[#42A1E3]'
      }
    ],
    [highPriorityCount, pendingCount, totalActionsCount, t]
  );

  const actionCenterTabs = useMemo(
    () => [
      {
        id: 'all' as const,
        label: t('tabs.all'),
        badgeClass: actionCenterTokens.tabBadgeDefault
      },
      {
        id: 'alert' as const,
        label: t('tabs.alert'),
        count: alertTabStats?.total ?? 0,
        badgeClass: actionCenterTokens.tabBadgeAlert
      },
      {
        id: 'task' as const,
        label: t('tabs.task'),
        count: taskTabStats?.total ?? 0,
        badgeClass: actionCenterTokens.tabBadgeTask
      }
    ],
    [alertTabStats?.total, taskTabStats?.total, t]
  );

  const renderFeedItem = (
    item: ActionItem | ChatThreadResponse | (typeof mergedFeedItems)[number]
  ) => {
    if (isAllTypesView && item && typeof item === 'object' && 'kind' in item) {
      if (item.kind === 'message') {
        return (
          <ChatMessageCard
            key={item.id}
            chat={item.chat}
            onChatClick={handleChatClick}
            variant="card"
          />
        );
      }
      const actionItem = item.action;
      return (
        <ActionItemCard
          key={item.id}
          item={actionItem}
          currentUserId={authUser?.id}
          onClick={setSelectedItem}
          onAcknowledge={(e, id) => {
            e.stopPropagation();
            acknowledgeMutation.mutate(id);
          }}
          onMarkComplete={(e) => {
            e.stopPropagation();
            requestCompleteTask(actionItem);
          }}
          onRenewCarePlan={(e, row) => {
            e.stopPropagation();
            void handleRenewCarePlan(row);
          }}
          onShowShiftDetails={
            canReviewShiftDetails
              ? (e, row) => {
                  e.stopPropagation();
                  handleShowShiftDetails(row);
                }
              : undefined
          }
          onReviewBlackoutException={(e, row) => {
            e.stopPropagation();
            setSelectedItem(row);
          }}
          onReviewMileageClaim={(e, row) => {
            e.stopPropagation();
            setSelectedItem(row);
          }}
          onReviewClockoutTimeChange={(e, row) => {
            e.stopPropagation();
            setSelectedItem(row);
          }}
          isAcknowledging={acknowledgeMutation.isPending}
        />
      );
    }

    if (isMessageView || (item && 'participants' in item)) {
      const chat = item as ChatThreadResponse;
      return (
        <ChatMessageCard
          key={chat.id}
          chat={chat}
          onChatClick={handleChatClick}
          variant="list"
        />
      );
    }

    const actionItem = item as ActionItem;
    return (
      <ActionItemCard
        key={actionItem.id}
        item={actionItem}
        currentUserId={authUser?.id}
        onClick={setSelectedItem}
        onAcknowledge={(e, id) => {
          e.stopPropagation();
          acknowledgeMutation.mutate(id);
        }}
        onMarkComplete={(e) => {
          e.stopPropagation();
          requestCompleteTask(actionItem);
        }}
        onRenewCarePlan={(e, row) => {
          e.stopPropagation();
          void handleRenewCarePlan(row);
        }}
        onShowShiftDetails={
          canReviewShiftDetails
            ? (e, row) => {
                e.stopPropagation();
                handleShowShiftDetails(row);
              }
            : undefined
        }
        onReviewBlackoutException={(e, row) => {
          e.stopPropagation();
          setSelectedItem(row);
        }}
        onReviewMileageClaim={(e, row) => {
          e.stopPropagation();
          setSelectedItem(row);
        }}
        onReviewClockoutTimeChange={(e, row) => {
          e.stopPropagation();
          setSelectedItem(row);
        }}
        isAcknowledging={acknowledgeMutation.isPending}
      />
    );
  };

  const emptyStateMessage = isMessageView
    ? search.trim()
      ? t('empty.noSearchResults')
      : t('empty.noMessages')
    : t('empty.noActionItems');

  const filterSearchPlaceholder = isMessageView
    ? t('searchConversations')
    : t('searchActionItems');

  const newChatHeaderAction =
    showNewChatHeader && (!isDsp || !dspNewChatCheckLoading) ? (
      <Button
        variant="filled"
        title={t('buttons.newChat')}
        icon={<Icon name="plus" className="icon-wrapper w-4 h-4 text-white" />}
        isIconFirst
        onClick={handleOpenUsersModal}
        className="rounded-md! shrink-0"
        parentClassName="shrink-0"
      />
    ) : !isDspMessagesPortal ? (
      <Button
        variant="filled"
        title={t('buttons.openChat')}
        icon={
          <Icon name="message" className="icon-wrapper w-4 h-4 text-white" />
        }
        isIconFirst
        onClick={() => navigateToChatPage()}
        className="rounded-md! shrink-0"
        parentClassName="shrink-0"
      />
    ) : null;

  // Show chat detail page if a chat is selected
  if (selectedChat) {
    return (
      <div className="flex h-[calc(100dvh-5.75rem-env(safe-area-inset-bottom,0px))] max-h-[calc(100dvh-5.75rem-env(safe-area-inset-bottom,0px))] min-h-[280px] w-full shrink-0 flex-col overflow-hidden">
        <ChatDetailPage
          isOpen={true}
          variant={isDspMessagesPortal ? 'dsp' : 'default'}
          onClose={handleBackToList}
          onThreadArchived={handleThreadArchived}
          onThreadRestored={handleThreadRestored}
          chat={selectedChat}
          inboxThreads={chatThreadsFlat}
          onSelectThread={(threadId) => {
            void handleSelectPeerThread(threadId);
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={
        isDspMessagesPortal
          ? 'mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col gap-6'
          : actionCenterTokens.pageCard
      }
    >
      {isDspMessagesPortal ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 px-4 pt-4 sm:px-5 sm:pt-5">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {t('messages.title')}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {t('messages.subtitle')}
              </p>
            </div>
            {newChatHeaderAction}
          </div>

          {displayLoading ? (
            <div className="px-4 sm:px-5">
              <MessageViewLoadingBlock />
            </div>
          ) : (
            <>
              <div className="px-4 sm:px-5">
                <div className="rounded-14px border border-border bg-card p-4">
                  <InputField
                    type="Search"
                    placeholder={t('searchConversations')}
                    icon="search"
                    iconFirst
                    iconClassName="text-muted-foreground/60"
                    onChange={(e) => setSearch(e.target.value)}
                    value={search}
                    parentClassName="w-full max-w-md"
                    className="rounded-xl!"
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t('messages.showingConversations', {
                      count: displayItems.length,
                      total: displayTotal
                    })}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                {displayItems.length === 0 ? (
                  <div className="rounded-14px border border-border bg-card p-12 text-center">
                    <Icon
                      name="notification"
                      className="icon-wrapper w-12 h-12 text-muted-foreground/60 mx-auto mb-4"
                    />
                    <p className="text-muted-foreground">{emptyStateMessage}</p>
                  </div>
                ) : (
                  <div className={LIST_SCROLL_CLASS}>
                    {displayItems.map((chat) =>
                      renderFeedItem(chat as ChatThreadResponse)
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          <ServerListPagination
            enabled={!selectedChat}
            isLoading={displayLoading}
            totalCount={paginationTotal}
            pageIndex={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      ) : (
        <>
          {isMobileLayout && !isDsp && (
            <div className="mb-1 flex flex-col gap-1">
              <div className="flex items-center gap-2.5">
                <Icon
                  name="backarrow"
                  onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
                  className="icon-wrapper h-4 w-4"
                />
                <h1 className="text-base font-semibold leading-7 text-foreground sm:text-lg">
                  {t('hero.title')}
                </h1>
              </div>
              <p className="pl-[26px] text-xs leading-relaxed text-muted-foreground">
                {t('hero.subtitle')}
              </p>
            </div>
          )}
          <div className="">
            <ActionCenterSummaryHero
              stats={summaryStats}
              headerAction={newChatHeaderAction}
              suppressMobileHeading={isMobileLayout && !isDsp}
            />

            <ActionCenterFilters
              searchPlaceholder={filterSearchPlaceholder}
              search={search}
              onSearchChange={(e) => setSearch(e.target.value)}
              typeFilter={typeFilter}
              onTypeChange={handleTypeFilterChange}
              typeFilterOptions={typeFilterOptions}
              statusFilter={statusFilter}
              onStatusChange={(val) =>
                handleServerFilterChange(setStatusFilter, val)
              }
              priorityFilter={priorityFilter}
              onPriorityChange={(val) =>
                handleServerFilterChange(setPriorityFilter, val)
              }
              showAdvanced={showAdvanced}
              onToggleAdvanced={() => setShowAdvanced((v) => !v)}
              assignedFilter={assignedFilter}
              onAssignedChange={setAssignedFilter}
              relatedFilter={relatedFilter}
              onRelatedChange={setRelatedFilter}
              startDate={startDate}
              onStartDateChange={setStartDate}
              endDate={endDate}
              onEndDateChange={setEndDate}
              onClearAll={handleClearAll}
            />

            <ActionCenterTabs
              tabs={actionCenterTabs}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          </div>

          {activeTab === 'alert' && !isDspMessagesPortal ? (
            <AlertTypeGroupsTable
              rows={alertGroupSummaries}
              selectedGroup={selectedAlertGroup}
              onSelectGroup={handleAlertGroupSelect}
              isLoading={showAlertSummaryLoading}
            />
          ) : null}

          <div className="space-y-[10px]">
            {displayLoading ? (
              isDsp ? (
                <DspActionItemListSkeleton count={4} />
              ) : (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  {t('loading')}
                </div>
              )
            ) : displayItems.length === 0 ? (
              <div className="rounded-xl border border-mediumDarkBorder bg-card p-8 text-center text-md text-grey500 dark:border-base200 dark:bg-base400">
                {emptyStateMessage}
              </div>
            ) : (
              displayItems.map((item) => renderFeedItem(item))
            )}
          </div>

          <ActionCenterPagination
            pageIndex={page}
            pageSize={pageSize}
            totalCount={paginationTotal}
            onPageChange={setPage}
            isLoading={displayLoading}
          />
        </>
      )}

      <ActionItemModal
        item={selectedItem}
        uiKind={getItemDisplayType(selectedItem)}
        currentUserId={authUser?.id}
        onClose={() => setSelectedItem(null)}
        onAcknowledge={async (id) => {
          await acknowledgeMutation.mutateAsync(id);
          setSelectedItem(null);
        }}
        onMarkComplete={(id) => {
          const row = filteredItems.find((x) => x.id === id) ?? selectedItem;
          if (row) requestCompleteTask(row);
        }}
        onVerifyTask={(id) => {
          const row = filteredItems.find((x) => x.id === id) ?? selectedItem;
          if (row) requestVerifyTask(row);
        }}
        onRenewCarePlan={(item) => void handleRenewCarePlan(item)}
        onShowShiftDetails={
          canReviewShiftDetails
            ? (item) => handleShowShiftDetails(item)
            : undefined
        }
        onApproveBlackoutException={
          canDecideBlackoutException
            ? (item) => {
                void handleApproveBlackoutException(item);
              }
            : undefined
        }
        onDenyBlackoutException={
          canDecideBlackoutException ? handleOpenBlackoutDeny : undefined
        }
        onApproveMileageClaim={(item, mileageClassification) => {
          void handleApproveMileageClaim(item, mileageClassification);
        }}
        onDenyMileageClaim={handleOpenMileageDeny}
        onApproveClockoutTimeChange={(item, approvedEndedAt) => {
          void handleApproveClockoutTimeChange(item, approvedEndedAt);
        }}
        onRejectClockoutTimeChange={handleOpenClockoutReject}
        isAcknowledging={acknowledgeMutation.isPending}
        isCompleting={completeMutation.isPending}
        isResolvingBlackout={isResolvingBlackout}
        isResolvingMileage={isResolvingMileage}
        isResolvingClockoutTimeChange={isResolvingClockoutTimeChange}
      />

      <Modal
        isOpen={Boolean(blackoutDenyTarget)}
        onClose={() => {
          if (denyBlackoutMutation.isPending) return;
          setBlackoutDenyTarget(null);
        }}
        title={t('actionItem.modal.denyExceptionTitle', {
          defaultValue: 'Deny Exception'
        })}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('modals.cancel')}
              isDisabled={denyBlackoutMutation.isPending}
              onClick={() => setBlackoutDenyTarget(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actionItem.modal.denyException', {
                defaultValue: 'Deny'
              })}
              isLoading={denyBlackoutMutation.isPending}
              onClick={() => void handleConfirmBlackoutDeny()}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <TextArea
          name="blackoutDenialReason"
          label={t('actionItem.modal.denialReasonLabel', {
            defaultValue: 'Denial reason'
          })}
          isRequired
          value={blackoutDenialReason}
          onChange={(e) => setBlackoutDenialReason(e.target.value)}
          placeholder={t('actionItem.modal.denialReasonPlaceholder', {
            defaultValue: 'Explain why this clock-in is denied'
          })}
          rows={4}
        />
      </Modal>

      <Modal
        isOpen={Boolean(mileageDenyTarget)}
        onClose={() => {
          if (rejectMileageMutation.isPending) return;
          setMileageDenyTarget(null);
        }}
        title={t('actionItem.modal.rejectMileageTitle', {
          defaultValue: 'Reject Mileage Claim'
        })}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('modals.cancel')}
              isDisabled={rejectMileageMutation.isPending}
              onClick={() => setMileageDenyTarget(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actionItem.modal.rejectMileage', {
                defaultValue: 'Reject Mileage'
              })}
              isLoading={rejectMileageMutation.isPending}
              onClick={() => void handleConfirmMileageDeny()}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <TextArea
          name="mileageRejectionReason"
          label={t('actionItem.modal.rejectionReasonLabel', {
            defaultValue: 'Rejection reason'
          })}
          isRequired
          value={mileageRejectionReason}
          onChange={(e) => setMileageRejectionReason(e.target.value)}
          placeholder={t('actionItem.modal.mileageRejectionReasonPlaceholder', {
            defaultValue: 'Explain why this mileage claim is rejected'
          })}
          rows={4}
        />
      </Modal>

      <Modal
        isOpen={Boolean(clockoutRejectTarget)}
        onClose={() => {
          if (rejectClockoutMutation.isPending) return;
          setClockoutRejectTarget(null);
        }}
        title={t('actionItem.modal.rejectTimeChangeTitle', {
          defaultValue: 'Reject Time Change'
        })}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('modals.cancel')}
              isDisabled={rejectClockoutMutation.isPending}
              onClick={() => setClockoutRejectTarget(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actionItem.modal.rejectTimeChange', {
                defaultValue: 'Reject Time Change'
              })}
              isLoading={rejectClockoutMutation.isPending}
              onClick={() => void handleConfirmClockoutReject()}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <TextArea
          name="clockoutRejectionReason"
          label={t('actionItem.modal.rejectionReasonLabel', {
            defaultValue: 'Rejection reason'
          })}
          isRequired
          value={clockoutRejectionReason}
          onChange={(e) => setClockoutRejectionReason(e.target.value)}
          placeholder={t(
            'actionItem.modal.clockoutRejectionReasonPlaceholder',
            {
              defaultValue: 'Explain why this clock-out time change is rejected'
            }
          )}
          rows={4}
        />
      </Modal>

      <DeleteModal
        isOpen={!!itemPendingCompletion}
        onClose={() => setItemPendingCompletion(null)}
        onConfirm={confirmCompleteTask}
        title={t('modals.markCompleteTitle')}
        description={t('modals.markCompleteDescription')}
        confirmButtonText={t('modals.markCompleteConfirm')}
        cancelButtonText={t('modals.cancel')}
        isLoading={completeMutation.isPending}
        confirmButtonVariant="filled"
        iconName="validcheck"
        iconContainerClassName="bg-green-50 dark:bg-green-900/40"
        iconClassName="icon-wrapper w-6 h-6 text-green-600"
      />

      <TaskVerificationModal
        item={itemPendingVerification}
        onClose={() => setItemPendingVerification(null)}
        onVerify={confirmVerifyTask}
        isVerifying={verifyMutation.isPending}
      />

      <UsersModal
        isOpen={isUsersModalOpen}
        onClose={handleCloseUsersModal}
        onChatCreated={handleChatCreated}
        onOpenExistingChat={(threadId) => {
          void handleOpenExistingChat(threadId);
        }}
      />
      <DspNewMessageModal
        isOpen={isDspNewMessageOpen}
        onClose={handleCloseDspNewMessage}
        onCreated={handleDspChatCreated}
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
    </div>
  );
};

export default ActionCenter;
