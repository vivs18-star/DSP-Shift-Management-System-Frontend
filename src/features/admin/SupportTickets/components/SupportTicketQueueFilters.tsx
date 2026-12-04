import { useMemo } from 'react';

import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import { filterAssigneeOption } from '../utils/assignee';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TEAM_LABELS,
  UNASSIGNED_ASSIGNEE_FILTER
} from '../utils/display';

import type {
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRoutedTeam,
  SupportTicketStatus
} from '@api/types/supportTickets.dto';

const filterInputClassName =
  'rounded-xl! text-foreground! placeholder:text-muted-foreground! bg-card! dark:bg-card/90!';

type SupportTicketQueueFiltersProps = {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  requesterFilter: string;
  onRequesterChange: (value: string) => void;
  requesterOptions: OptionTypeGlobal[];
  isLoadingRequesters?: boolean;
  showRequesterFilter?: boolean;
  statusFilter: string;
  onStatusChange: (value: string) => void;
  priorityFilter: string;
  onPriorityChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  teamFilter: string;
  onTeamChange: (value: string) => void;
  assigneeFilter: string;
  onAssigneeChange: (value: string) => void;
  assigneeOptions: OptionTypeGlobal[];
  isLoadingAssignees?: boolean;
  showAssigneeFilter?: boolean;
};

export const SupportTicketQueueFilters = ({
  searchQuery,
  onSearchChange,
  requesterFilter,
  onRequesterChange,
  requesterOptions,
  isLoadingRequesters = false,
  showRequesterFilter = false,
  statusFilter,
  onStatusChange,
  priorityFilter,
  onPriorityChange,
  categoryFilter,
  onCategoryChange,
  teamFilter,
  onTeamChange,
  assigneeFilter,
  onAssigneeChange,
  assigneeOptions,
  isLoadingAssignees = false,
  showAssigneeFilter = false
}: SupportTicketQueueFiltersProps) => {
  const { t } = useTranslation('supportTickets');

  const statusOptions = useMemo(
    () => [
      { label: t('queue.allStatuses'), value: '' },
      ...(Object.keys(STATUS_LABELS) as SupportTicketStatus[]).map((value) => ({
        label: t(`statuses.${value}`, { defaultValue: STATUS_LABELS[value] }),
        value
      }))
    ],
    [t]
  );

  const priorityOptions = useMemo(
    () => [
      { label: t('queue.allPriorities'), value: '' },
      ...(Object.keys(PRIORITY_LABELS) as SupportTicketPriority[]).map(
        (value) => ({
          label: t(`priorities.${value}`, {
            defaultValue: PRIORITY_LABELS[value]
          }),
          value
        })
      )
    ],
    [t]
  );

  const categoryOptions = useMemo(
    () => [
      { label: t('queue.allCategories'), value: '' },
      ...(Object.keys(CATEGORY_LABELS) as SupportTicketCategory[]).map(
        (value) => ({
          label: t(`categories.${value}`, {
            defaultValue: CATEGORY_LABELS[value]
          }),
          value
        })
      )
    ],
    [t]
  );

  const teamOptions = useMemo(
    () => [
      { label: t('queue.allTeams'), value: '' },
      ...(Object.keys(TEAM_LABELS) as SupportTicketRoutedTeam[]).map(
        (value) => ({
          label: t(`teams.${value}`, { defaultValue: TEAM_LABELS[value] }),
          value
        })
      )
    ],
    [t]
  );

  const requesterSelectOptions = useMemo(
    () => [{ label: t('queue.allRequesters'), value: '' }, ...requesterOptions],
    [requesterOptions, t]
  );

  const assigneeSelectOptions = useMemo(
    () => [
      { label: t('queue.allAssignees'), value: '' },
      { label: t('queue.unassigned'), value: UNASSIGNED_ASSIGNEE_FILTER },
      ...assigneeOptions
    ],
    [assigneeOptions, t]
  );

  const handleSelectChange = (
    value: OptionTypeGlobal | readonly OptionTypeGlobal[] | null,
    onChange: (next: string) => void
  ) => {
    const selected = Array.isArray(value) ? (value[0] ?? null) : value;
    onChange(String(selected?.value ?? ''));
  };

  return (
    <div className="mb-4 flex w-full flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 dark:border-border/80 dark:bg-card/95">
      <div className="min-w-55 flex-1">
        <InputField
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t('queue.searchPlaceholder')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          parentClassName="w-full"
          inputClassName={filterInputClassName}
        />
      </div>
      {showRequesterFilter ? (
        <div className="w-full min-w-44 sm:w-52">
          <Select
            name="requester"
            value={
              requesterFilter
                ? (requesterSelectOptions.find(
                    (option) => option.value === requesterFilter
                  ) ?? null)
                : null
            }
            onChange={(value) => handleSelectChange(value, onRequesterChange)}
            options={requesterSelectOptions}
            placeholder={t('queue.allRequesters')}
            filterOption={filterAssigneeOption}
            isSearchable
            isClearable
            isLoading={isLoadingRequesters}
            className="rounded-xl!"
            parentClassName="!gap-0"
            portalRootId
          />
        </div>
      ) : null}
      <div className="w-full min-w-40 sm:w-44">
        <Select
          name="status"
          value={
            statusFilter
              ? (statusOptions.find(
                  (option) => option.value === statusFilter
                ) ?? null)
              : null
          }
          onChange={(value) => handleSelectChange(value, onStatusChange)}
          options={statusOptions}
          placeholder={t('queue.allStatuses')}
          isClearable
          className="rounded-xl!"
          parentClassName="!gap-0"
          portalRootId
        />
      </div>
      <div className="w-full min-w-40 sm:w-44">
        <Select
          name="priority"
          value={
            priorityFilter
              ? (priorityOptions.find(
                  (option) => option.value === priorityFilter
                ) ?? null)
              : null
          }
          onChange={(value) => handleSelectChange(value, onPriorityChange)}
          options={priorityOptions}
          placeholder={t('queue.allPriorities')}
          isClearable
          className="rounded-xl!"
          parentClassName="!gap-0"
          portalRootId
        />
      </div>
      <div className="w-full min-w-40 sm:w-44">
        <Select
          name="category"
          value={
            categoryFilter
              ? (categoryOptions.find(
                  (option) => option.value === categoryFilter
                ) ?? null)
              : null
          }
          onChange={(value) => handleSelectChange(value, onCategoryChange)}
          options={categoryOptions}
          placeholder={t('queue.allCategories')}
          isClearable
          className="rounded-xl!"
          parentClassName="!gap-0"
          portalRootId
        />
      </div>
      <div className="w-full min-w-40 sm:w-44">
        <Select
          name="team"
          value={
            teamFilter
              ? (teamOptions.find((option) => option.value === teamFilter) ??
                null)
              : null
          }
          onChange={(value) => handleSelectChange(value, onTeamChange)}
          options={teamOptions}
          placeholder={t('queue.allTeams')}
          isClearable
          className="rounded-xl!"
          parentClassName="!gap-0"
          portalRootId
        />
      </div>
      {showAssigneeFilter ? (
        <div className="w-full min-w-44 sm:w-52">
          <Select
            name="assignee"
            value={
              assigneeFilter
                ? (assigneeSelectOptions.find(
                    (option) => option.value === assigneeFilter
                  ) ?? null)
                : null
            }
            onChange={(value) => handleSelectChange(value, onAssigneeChange)}
            options={assigneeSelectOptions}
            placeholder={t('queue.allAssignees')}
            filterOption={filterAssigneeOption}
            isSearchable
            isClearable
            isLoading={isLoadingAssignees}
            className="rounded-xl!"
            parentClassName="!gap-0"
            portalRootId
          />
        </div>
      ) : null}
    </div>
  );
};
