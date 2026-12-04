import { useEffect, useMemo, useState } from 'react';

import { useGetGroupList } from '@api/group';
import { useGetPatientList } from '@api/patient';
import { PaginatedData } from '@api/types';
import { GroupDTO } from '@api/types/group.dto';
import { IClient } from '@api/types/patient.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import { actionCenterTokens } from '../utils/actionCenterTokens';

import ActionCenterFilterSelect from './ActionCenterFilterSelect';

import type { OptionTypeGlobal } from '@lib/Common/Select';

export function SlidersHorizontalIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M2 4.5H14"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M2 11.5H14"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="5.5" cy="4.5" r="1.75" fill="currentColor" />
      <circle cx="10.5" cy="11.5" r="1.75" fill="currentColor" />
    </svg>
  );
}

const ADVANCED_DATE_PROPS = {
  parentClassName: 'w-full min-w-0',
  className: actionCenterTokens.advancedDateInput,
  iconClassName: '',
  showIcon: true,
  icons: 'calendarDays' as const,
  isClearable: true,
  dateFormat: 'dd/MM/yyyy'
};

export const TYPE_FILTER_ALL_VALUE = 'all';
export const TYPE_FILTER_MESSAGE_VALUE = 'message';

export function useActionCenterFilterOptions() {
  const { t } = useTranslation('actionCenter');

  const { data: clientsData } = useGetPatientList({ optionsOnly: true });
  const { data: dspOptionsData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    optionsOnly: 'true',
    status: 'ACTIVE'
  });
  const { data: userOptionsData } = useGetUserList<UserDTO>({
    optionsOnly: 'true',
    status: 'ACTIVE'
  });
  const { data: groupsData } = useGetGroupList({ page: 1, limit: 200 });

  const typeFilterOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('typeOptions.all'), value: 'all' },
      { label: t('typeOptions.alert'), value: 'alert' },
      { label: t('typeOptions.task'), value: 'task' },
      { label: t('typeOptions.message'), value: 'message' }
    ],
    [t]
  );

  const statusFilterOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('statusOptions.all'), value: 'all' },
      { label: t('statusOptions.pending'), value: 'pending' },
      { label: t('statusOptions.acknowledged'), value: 'acknowledged' },
      { label: t('statusOptions.completed'), value: 'completed' },
      { label: t('statusOptions.unread'), value: 'unread' },
      { label: t('statusOptions.read'), value: 'read' },
      { label: t('statusOptions.overdue'), value: 'overdue' },
      { label: t('statusOptions.open'), value: 'open' },
      { label: t('statusOptions.in_progress'), value: 'in_progress' },
      { label: t('statusOptions.dsp_completed'), value: 'dsp_completed' },
      {
        label: t('statusOptions.pending_verification'),
        value: 'pending_verification'
      },
      { label: t('statusOptions.approved'), value: 'approved' },
      { label: t('statusOptions.rejected'), value: 'rejected' },
      { label: t('statusOptions.reopened'), value: 'reopened' }
    ],
    [t]
  );

  const priorityFilterOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('priorityOptions.all'), value: 'all' },
      { label: t('priorityOptions.low'), value: 'low' },
      { label: t('priorityOptions.medium'), value: 'medium' },
      { label: t('priorityOptions.high'), value: 'high' }
    ],
    [t]
  );

  const assignedStaticOptions = useMemo<OptionTypeGlobal[]>(() => {
    const users = Array.isArray(userOptionsData)
      ? userOptionsData
      : (((userOptionsData as PaginatedData<UserDTO> | undefined)?.rows ??
          []) as UserDTO[]);
    const groups =
      (groupsData as PaginatedData<GroupDTO> | undefined)?.rows ?? [];

    const userOptions = users
      .map((user) => {
        const name = combineName({
          names: [user.firstName, user.lastName]
        }).trim();
        if (!name || name === '-') return null;
        return { label: name, value: `user:${name}` };
      })
      .filter(Boolean) as OptionTypeGlobal[];

    const groupOptions = groups
      .map((group) => {
        const name = group.name?.trim();
        if (!name) return null;
        return { label: name, value: `group:${name}` };
      })
      .filter(Boolean) as OptionTypeGlobal[];

    return [
      { label: t('assignedOptions.all'), value: 'all' },
      ...userOptions,
      ...groupOptions
    ];
  }, [groupsData, t, userOptionsData]);

  const relatedStaticOptions = useMemo<OptionTypeGlobal[]>(() => {
    const rawClients = clientsData as
      | IClient[]
      | PaginatedData<IClient>
      | { data?: IClient[] | PaginatedData<IClient> }
      | undefined;
    const nested =
      rawClients && !Array.isArray(rawClients) && 'data' in rawClients
        ? rawClients.data
        : rawClients;
    const clients = Array.isArray(nested)
      ? nested
      : ((nested as PaginatedData<IClient> | undefined)?.rows ?? []);

    const dsps = Array.isArray(dspOptionsData)
      ? dspOptionsData
      : (((dspOptionsData as PaginatedData<UserDTO> | undefined)?.rows ??
          []) as UserDTO[]);

    const clientOptions = clients
      .map((client) => {
        const name = combineName({
          names: [client?.firstName, client?.lastName]
        }).trim();
        if (!name || name === '-') return null;
        return { label: name, value: `client:${name}` };
      })
      .filter(Boolean) as OptionTypeGlobal[];

    const dspOptions = dsps
      .map((dsp) => {
        const name = combineName({
          names: [dsp.firstName, dsp.lastName]
        }).trim();
        if (!name || name === '-') return null;
        return { label: name, value: `dsp:${name}` };
      })
      .filter(Boolean) as OptionTypeGlobal[];

    return [
      { label: t('relatedOptions.all'), value: 'all' },
      ...clientOptions,
      ...dspOptions
    ];
  }, [clientsData, dspOptionsData, t]);

  return {
    typeFilterOptions,
    statusFilterOptions,
    priorityFilterOptions,
    assignedStaticOptions,
    relatedStaticOptions
  };
}

export interface ActionCenterFiltersProps {
  searchPlaceholder?: string;
  search: string;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  statusFilter: OptionTypeGlobal | null;
  onStatusChange: (val: OptionTypeGlobal | null) => void;
  priorityFilter: OptionTypeGlobal | null;
  onPriorityChange: (val: OptionTypeGlobal | null) => void;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  assignedFilter: OptionTypeGlobal | null;
  onAssignedChange: (val: OptionTypeGlobal | null) => void;
  relatedFilter: OptionTypeGlobal | null;
  onRelatedChange: (val: OptionTypeGlobal | null) => void;
  startDate: Date | string;
  onStartDateChange: (date: Date | string) => void;
  endDate: Date | string;
  onEndDateChange: (date: Date | string) => void;
  onClearAll: () => void;
  typeFilter: OptionTypeGlobal | null;
  onTypeChange: (val: OptionTypeGlobal | null) => void;
  typeFilterOptions?: OptionTypeGlobal[];
  totalCount?: number;
  filteredCount?: number;
}

const ActionCenterFilters: React.FC<ActionCenterFiltersProps> = ({
  searchPlaceholder,
  search,
  onSearchChange,
  statusFilter,
  onStatusChange,
  priorityFilter,
  onPriorityChange,
  showAdvanced,
  onToggleAdvanced,
  assignedFilter,
  onAssignedChange,
  relatedFilter,
  onRelatedChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  onClearAll,
  typeFilter,
  onTypeChange,
  typeFilterOptions: typeFilterOptionsProp
}) => {
  const { t } = useTranslation('actionCenter');
  const {
    typeFilterOptions: defaultTypeOptions,
    statusFilterOptions,
    priorityFilterOptions,
    assignedStaticOptions,
    relatedStaticOptions
  } = useActionCenterFilterOptions();

  const typeFilterOptions = typeFilterOptionsProp ?? defaultTypeOptions;
  const resolvedSearchPlaceholder = searchPlaceholder ?? t('searchActionItems');

  const typeVal = typeFilter ?? typeFilterOptions[0];
  const statusVal = statusFilter ?? statusFilterOptions[0];
  const priorityVal = priorityFilter ?? priorityFilterOptions[0];
  const assignedVal = assignedFilter ?? assignedStaticOptions[0];
  const relatedVal = relatedFilter ?? relatedStaticOptions[0];

  /** Mobile: keep filters collapsed so the list stays above the fold. */
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (showAdvanced) setMobileFiltersOpen(true);
  }, [showAdvanced]);

  const handleToggleAdvanced = () => {
    if (!showAdvanced) setMobileFiltersOpen(true);
    onToggleAdvanced();
  };

  const renderStatusPrioritySelects = () => (
    <>
      <ActionCenterFilterSelect
        label={t('filters.status')}
        options={statusFilterOptions}
        value={statusVal}
        onChange={(value) => onStatusChange(value)}
        placeholder={t('statusOptions.all')}
      />
      <ActionCenterFilterSelect
        label={t('filters.priority')}
        options={priorityFilterOptions}
        value={priorityVal}
        onChange={(value) => onPriorityChange(value)}
        placeholder={t('priorityOptions.all')}
      />
    </>
  );

  const renderAdvancedFiltersGrid = () =>
    showAdvanced ? (
      <div
        className={`grid grid-cols-1 gap-3 border-t border-t-mediumDarkBorder pt-4 mt-4 md:grid-cols-2 lg:grid-cols-4 dark:border-t-base200 ${actionCenterTokens.advancedFiltersMobilePad}`}
      >
        <ActionCenterFilterSelect
          label={t('filters.assignedTo')}
          options={assignedStaticOptions}
          value={assignedVal}
          onChange={(value) => onAssignedChange(value)}
          placeholder={t('assignedOptions.all')}
        />
        <ActionCenterFilterSelect
          label={t('filters.relatedTo')}
          options={relatedStaticOptions}
          value={relatedVal}
          onChange={(value) => onRelatedChange(value)}
          placeholder={t('relatedOptions.all')}
        />
        <div className="">
          <span className="fieldLabelRG">{t('filters.startDate')}</span>
          <CustomDatePicker
            selected={startDate}
            onChange={(date) => onStartDateChange(date)}
            placeholderText={t('filters.datePlaceholder')}
            {...ADVANCED_DATE_PROPS}
          />
        </div>
        <div className="">
          <span className="fieldLabelRG">{t('filters.endDate')}</span>
          <CustomDatePicker
            selected={endDate}
            onChange={(date) => onEndDateChange(date)}
            placeholderText={t('filters.datePlaceholder')}
            {...ADVANCED_DATE_PROPS}
          />
        </div>
      </div>
    ) : null;

  return (
    <div className="border border-mediumDarkBorder rounded-[8px] p-[16px] md:p-[20px] bg-white dark:bg-base400 dark:border-base200">
      <div className="flex items-center justify-between mb-[12px] md:mb-[16px] gap-2">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-grey500">
          <Icon
            name="filter"
            strokeWidth="2"
            className="size-[16px] stroke-grey500"
          />
          <span className="inline-block">{t('filters.title')}</span>
        </div>
        <div className="inline-flex items-center gap-3 md:gap-[14px] shrink-0">
          <button
            type="button"
            onClick={onClearAll}
            className="cursor-pointer text-[12px] text-grey500 font-semibold hover:underline"
          >
            {t('filters.clearAll')}
          </button>
          <button
            type="button"
            onClick={handleToggleAdvanced}
            aria-expanded={showAdvanced}
            aria-label={
              showAdvanced
                ? t('filters.hideAdvanced')
                : t('filters.advancedFilters')
            }
            className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-grey500 hover:underline"
          >
            <Icon
              name="slidersHorizontal"
              strokeWidth="2"
              className="size-[16px] stroke-grey500 md:size-[14px]"
            />
            <span className="md:hidden">
              {showAdvanced
                ? t('filters.hideAdvancedShort')
                : t('filters.advancedShort')}
            </span>
            <span className="hidden md:inline">
              {showAdvanced
                ? t('filters.hideAdvanced')
                : t('filters.advancedFilters')}
            </span>
          </button>
        </div>
      </div>

      <div className="relative">
        <Icon
          name="search"
          className="size-[18px] stroke-grey500 absolute top-[50%] translate-y-[-50%] left-[8px]"
        />
        <input
          value={search}
          onChange={onSearchChange}
          placeholder={resolvedSearchPlaceholder}
          className="inputRG pl-[30px]!"
        />
      </div>

      {/* Mobile: collapsed by default — Type is driven by tabs */}
      <div className="md:hidden mt-3">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((open) => !open)}
          aria-expanded={mobileFiltersOpen}
          className="inline-flex w-full items-center justify-between rounded-lg border border-mediumDarkBorder px-3 py-2 text-[12px] font-semibold text-grey500 dark:border-base200"
        >
          <span>
            {mobileFiltersOpen
              ? t('filters.hideFilters')
              : t('filters.showFilters')}
          </span>
          <Icon
            name="chevronDown"
            className={`size-4 stroke-grey500 transition-transform ${mobileFiltersOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {mobileFiltersOpen ? (
          <div className="mt-3 grid grid-cols-1 gap-3">
            {renderStatusPrioritySelects()}
            {renderAdvancedFiltersGrid()}
          </div>
        ) : null}
      </div>

      {/* Desktop: full filter row including Type */}
      <div className="mt-3 hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        <ActionCenterFilterSelect
          label={t('filters.type')}
          options={typeFilterOptions}
          value={typeVal}
          onChange={(value) => onTypeChange(value)}
          placeholder={t('typeOptions.all')}
        />
        {renderStatusPrioritySelects()}
      </div>
      <div className="hidden md:block">{renderAdvancedFiltersGrid()}</div>
    </div>
  );
};

export default ActionCenterFilters;
