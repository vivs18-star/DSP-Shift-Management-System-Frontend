import { useCallback, useMemo, useState } from 'react';

import {
  useSupportTicketAssignees,
  useSupportTicketRequesters,
  useSupportTicketsList
} from '@api/supportTickets';
import { USER_ROLE } from '@api/types/user.dto';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { Table } from '@lib/Common/Table';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { AssignSupportTicketModal } from './components/AssignSupportTicketModal';
import { CreateTicketModal } from './components/CreateTicketModal';
import { SupportTicketQueueFilters } from './components/SupportTicketQueueFilters';
import { useSupportTicketColumns } from './components/useSupportTicketColumns';
import { buildAssigneeOptions } from './utils/assignee';
import { canAssignSupportTickets } from './utils/canAssign';
import {
  SUPPORT_TICKET_TRIAGE_TAB,
  SUPPORT_TICKET_TRIAGE_TAB_LABEL_KEYS,
  TRIAGE_CRITICAL_PRIORITY,
  UNASSIGNED_ASSIGNEE_FILTER,
  type SupportTicketTriageTab
} from './utils/display';
import { getSupportTicketDetailPath } from './utils/paths';
import {
  hasFullSupportTicketAccess,
  isSupportTicketRequester
} from './utils/roles';
import {
  supportTicketQueueCellPaddingClass,
  supportTicketQueueContainerClass,
  supportTicketQueueTableClass,
  supportTicketText,
  supportTicketTextMuted
} from './utils/ui';

import type {
  ListSupportTicketsParams,
  SupportTicketCategory,
  SupportTicketListItem,
  SupportTicketPriority,
  SupportTicketRoutedTeam,
  SupportTicketStatus
} from '@api/types/supportTickets.dto';
import type { SortingState } from '@tanstack/react-table';

const TRIAGE_TAB_IDS = Object.values(SUPPORT_TICKET_TRIAGE_TAB);

export const SupportTicketsQueue = () => {
  const { t } = useTranslation('supportTickets');
  const navigate = useNavigate();
  const user = useAppSelector(currentUser);
  const { canCreate, canEdit } = usePermission('SUPPORT_TICKETS');
  const canAssign = canAssignSupportTickets(user?.role?.slug, canEdit);
  // Only Admin/SuperAdmin get the full queue (all tickets, triage tabs,
  // queue-wide filters, assignment).
  const isFullAccess = hasFullSupportTicketAccess(user?.role?.slug);
  // DSP/CC see their own submitted tickets; custom staff see tickets assigned
  // to them. Both use the lean list layout (no triage tabs, no filters).
  const isRequester = isSupportTicketRequester(user?.role?.slug);
  // DSPs raise tickets via Help Chat only — hide the manual create CTA.
  const showCreateTicket =
    canCreate && user?.role?.slug?.toUpperCase() !== USER_ROLE.DSP;

  const [triageTab, setTriageTab] = useState<SupportTicketTriageTab>(
    SUPPORT_TICKET_TRIAGE_TAB.ALL
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [requesterFilter, setRequesterFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [ticketToAssign, setTicketToAssign] =
    useState<SupportTicketListItem | null>(null);

  const { data: assignees = [], isLoading: isLoadingAssignees } =
    useSupportTicketAssignees(isFullAccess);
  const assigneeOptions = useMemo(
    () =>
      buildAssigneeOptions(assignees, {
        currentUserId: user?.id,
        currentUserLabel: t('queue.you')
      }),
    [assignees, user?.id, t]
  );

  const { data: requesters = [], isLoading: isLoadingRequesters } =
    useSupportTicketRequesters();
  const requesterOptions = useMemo(
    () =>
      buildAssigneeOptions(requesters, {
        currentUserId: user?.id,
        currentUserLabel: t('queue.you')
      }),
    [requesters, user?.id, t]
  );

  const effectiveAssigneeFilter =
    triageTab === SUPPORT_TICKET_TRIAGE_TAB.UNASSIGNED
      ? UNASSIGNED_ASSIGNEE_FILTER
      : triageTab === SUPPORT_TICKET_TRIAGE_TAB.MINE && user?.id
        ? user.id
        : assigneeFilter;

  const effectivePriorityFilter =
    triageTab === SUPPORT_TICKET_TRIAGE_TAB.CRITICAL
      ? TRIAGE_CRITICAL_PRIORITY
      : priorityFilter;

  const listParams = useMemo((): ListSupportTicketsParams => {
    const sortId = sorting[0]?.id;
    const sortBy =
      sortId === 'createdAt' ||
      sortId === 'updatedAt' ||
      sortId === 'priority' ||
      sortId === 'status' ||
      sortId === 'ticketNumber'
        ? sortId
        : 'createdAt';

    return {
      search: searchQuery || undefined,
      requesterUserId: requesterFilter || undefined,
      status: (statusFilter || undefined) as SupportTicketStatus | undefined,
      priority: (effectivePriorityFilter || undefined) as
        | SupportTicketPriority
        | undefined,
      issueCategory: (categoryFilter || undefined) as
        | SupportTicketCategory
        | undefined,
      routedTeam: (teamFilter || undefined) as
        | SupportTicketRoutedTeam
        | undefined,
      assignedToUserId: effectiveAssigneeFilter || undefined,
      page: pageIndex,
      limit: pageSize,
      sortBy,
      sortOrder: sorting[0]?.desc ? 'DESC' : 'ASC'
    };
  }, [
    searchQuery,
    requesterFilter,
    statusFilter,
    effectivePriorityFilter,
    categoryFilter,
    teamFilter,
    effectiveAssigneeFilter,
    pageIndex,
    pageSize,
    sorting
  ]);

  const { data, isLoading } = useSupportTicketsList(listParams);
  const tickets = data?.items ?? [];
  const totalCount = data?.total ?? 0;

  const handleViewTicket = useCallback(
    (ticket: SupportTicketListItem) => {
      navigate(getSupportTicketDetailPath(ticket.id, user?.role?.slug));
    },
    [navigate, user?.role?.slug]
  );

  const handleAssignTicket = useCallback((ticket: SupportTicketListItem) => {
    setTicketToAssign(ticket);
  }, []);

  const columns = useSupportTicketColumns({
    onViewTicket: handleViewTicket,
    onAssignTicket: canAssign ? handleAssignTicket : undefined,
    canAssign
  });

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPageIndex(1);
  };

  const handleTriageChange = (next: SupportTicketTriageTab) => {
    setTriageTab(next);
    setPageIndex(1);
    if (
      next === SUPPORT_TICKET_TRIAGE_TAB.UNASSIGNED ||
      next === SUPPORT_TICKET_TRIAGE_TAB.MINE
    ) {
      setAssigneeFilter('');
    }
    if (next === SUPPORT_TICKET_TRIAGE_TAB.CRITICAL) {
      setPriorityFilter('');
    }
  };

  const triageTabs = useMemo(
    () =>
      TRIAGE_TAB_IDS.map((id) => ({
        id,
        label: t(SUPPORT_TICKET_TRIAGE_TAB_LABEL_KEYS[id])
      })),
    [t]
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-dsp-cta/10 text-dsp-cta ring-1 ring-inset ring-dsp-cta/20 dark:bg-dsp-link/12 dark:text-dsp-link dark:ring-dsp-link/25">
            <Icon
              name="supportticket"
              className="icon-wrapper h-5 w-5 text-current"
            />
          </span>
          <div>
            <h1 className={`text-2xl font-semibold ${supportTicketText}`}>
              {isFullAccess
                ? t('queue.title')
                : isRequester
                  ? t('queue.myTitle')
                  : t('queue.assignedTitle')}
            </h1>
            <p className={`mt-0.5 text-sm ${supportTicketTextMuted}`}>
              {isFullAccess
                ? t('queue.subtitle')
                : isRequester
                  ? t('queue.mySubtitle')
                  : t('queue.assignedSubtitle')}
            </p>
          </div>
        </div>
        {showCreateTicket && (
          <Button
            variant="filled"
            title={t('queue.createTicket')}
            onClick={() => setCreateModalOpen(true)}
            icon={
              <Icon
                name="supportticket"
                className="icon-wrapper h-4 w-4 text-white"
              />
            }
            isIconFirst
            className="shrink-0 rounded-xl transition-opacity hover:opacity-90"
          />
        )}
      </div>

      {isFullAccess ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {triageTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTriageChange(tab.id)}
              className={clsx(
                'cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                triageTab === tab.id
                  ? 'bg-dsp-cta text-on-brand dark:bg-dsp-link'
                  : 'bg-card text-muted-foreground ring-1 ring-inset ring-border hover:bg-dsp-cta/8 hover:text-foreground dark:bg-card/90 dark:text-foreground/70 dark:ring-border/80 dark:hover:bg-dsp-link/10'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <SupportTicketQueueFilters
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setPageIndex(1);
        }}
        requesterFilter={requesterFilter}
        onRequesterChange={(value) => {
          setRequesterFilter(value);
          setPageIndex(1);
        }}
        requesterOptions={requesterOptions}
        isLoadingRequesters={isLoadingRequesters}
        showRequesterFilter={isFullAccess}
        statusFilter={statusFilter}
        onStatusChange={(value) => {
          setStatusFilter(value);
          setPageIndex(1);
        }}
        priorityFilter={
          triageTab === SUPPORT_TICKET_TRIAGE_TAB.CRITICAL
            ? TRIAGE_CRITICAL_PRIORITY
            : priorityFilter
        }
        onPriorityChange={(value) => {
          setTriageTab(SUPPORT_TICKET_TRIAGE_TAB.ALL);
          setPriorityFilter(value);
          setPageIndex(1);
        }}
        categoryFilter={categoryFilter}
        onCategoryChange={(value) => {
          setCategoryFilter(value);
          setPageIndex(1);
        }}
        teamFilter={teamFilter}
        onTeamChange={(value) => {
          setTeamFilter(value);
          setPageIndex(1);
        }}
        assigneeFilter={
          triageTab === SUPPORT_TICKET_TRIAGE_TAB.UNASSIGNED
            ? UNASSIGNED_ASSIGNEE_FILTER
            : triageTab === SUPPORT_TICKET_TRIAGE_TAB.MINE && user?.id
              ? user.id
              : assigneeFilter
        }
        onAssigneeChange={(value) => {
          setTriageTab(SUPPORT_TICKET_TRIAGE_TAB.ALL);
          setAssigneeFilter(value);
          setPageIndex(1);
        }}
        assigneeOptions={assigneeOptions}
        isLoadingAssignees={isLoadingAssignees}
        showAssigneeFilter={isFullAccess}
      />

      <Table
        data={tickets}
        columns={columns}
        totalCount={totalCount}
        pageIndex={pageIndex}
        pageSize={pageSize}
        sorting={sorting}
        setSorting={setSorting}
        onPageChange={setPageIndex}
        onPageSizeChange={handlePageSizeChange}
        isLoading={isLoading}
        pagination
        className={clsx('rounded-2xl!', supportTicketQueueContainerClass)}
        tableClassName={supportTicketQueueTableClass}
        // The shared Table rounds the header itself at 10px; with the 2xl
        // container that leaves card-colored wedges in the corners, so let the
        // container's overflow do the clipping instead.
        theadClassName="sticky top-0 z-10 rounded-none! bg-muted"
        thClassName={clsx(
          'first:rounded-none! last:rounded-none!',
          supportTicketQueueCellPaddingClass
        )}
        tdClassName={supportTicketQueueCellPaddingClass}
        tbodyRowClassName="bg-card transition-colors hover:bg-dsp-cta/5 dark:hover:bg-dsp-link/8"
      />

      <CreateTicketModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(ticketId) =>
          navigate(getSupportTicketDetailPath(ticketId, user?.role?.slug))
        }
      />

      {canAssign && ticketToAssign ? (
        <AssignSupportTicketModal
          isOpen
          ticketId={ticketToAssign.id}
          currentAssignee={ticketToAssign.assignedTo}
          existingGithubIssueNumber={ticketToAssign.githubIssueNumber}
          existingGithubIssueUrl={ticketToAssign.githubIssueUrl}
          assigneeOptions={assigneeOptions}
          currentUserId={user?.id}
          isLoadingUsers={isLoadingAssignees}
          onClose={() => setTicketToAssign(null)}
        />
      ) : null}
    </div>
  );
};

export default SupportTicketsQueue;
