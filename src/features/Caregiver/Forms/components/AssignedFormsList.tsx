import { useMemo, useState, type ReactNode } from 'react';

import Icon from '@lib/Common/Icon';
import { DspFormListSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDate as formatPreferredDate } from '@/helper/dateUtils';

import { dspFormsTokens } from '../utils/dspFormsTokens';

import DspFormsFilterSelect from './DspFormsFilterSelect';

import type {
  AssignedFormSubmissionStatus,
  DspFormTemplateListItem
} from '@features/admin/FormBuilder/api/types';
import type { OptionTypeGlobal } from '@lib/Common/Select';

export type AssignedFormsFilter = 'all' | AssignedFormSubmissionStatus;

interface AssignedFormsListProps {
  forms: DspFormTemplateListItem[];
  isLoading: boolean;
  /** The forms request failed and there is no list to show. */
  isError?: boolean;
  onRetry?: () => void;
  filter: AssignedFormsFilter;
  onFilterChange: (filter: AssignedFormsFilter) => void;
  onOpenForm: (form: DspFormTemplateListItem) => void;
  onViewSubmission: (form: DspFormTemplateListItem) => void;
  headerAction?: ReactNode;
}

const PAGE_SIZE = 8;

function useAssignedFormsFilterOptions() {
  const { t } = useTranslation('forms');

  const filterOptions = useMemo(
    () => [
      { value: 'all' as const, label: t('tabs.all') },
      { value: 'PENDING' as const, label: t('tabs.pending') },
      { value: 'SUBMITTED' as const, label: t('tabs.submitted') }
    ],
    [t]
  );

  const statusFilterOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { value: 'all', label: t('statusOptions.all') },
      { value: 'PENDING', label: t('statusOptions.pending') },
      { value: 'DRAFT', label: t('statusOptions.draft') },
      { value: 'SUBMITTED', label: t('statusOptions.submitted') }
    ],
    [t]
  );

  const priorityFilterOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { value: 'all', label: t('priorityOptions.all') },
      { value: 'high', label: t('priorityOptions.high') },
      { value: 'medium', label: t('priorityOptions.medium') },
      { value: 'low', label: t('priorityOptions.low') }
    ],
    [t]
  );

  return {
    filterOptions,
    statusFilterOptions,
    priorityFilterOptions
  };
}

function formatDate(value?: string | null) {
  if (!value) return '-';
  return formatPreferredDate(value) || '-';
}

function resolveStatus(
  item: DspFormTemplateListItem
): AssignedFormSubmissionStatus {
  if (item.submissionStatus) return item.submissionStatus;
  return item.hasSubmitted ? 'SUBMITTED' : 'PENDING';
}

function statusBadgeClass(status: AssignedFormSubmissionStatus) {
  switch (status) {
    case 'SUBMITTED':
      return 'bg-emerald-100 text-emerald-800 border border-emerald-200/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/30';
    case 'DRAFT':
      return 'bg-sky-100 text-sky-800 border border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30';
    default:
      return 'bg-amber-100 text-amber-800 border border-amber-200/50 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/30';
  }
}

function statusLabel(
  status: AssignedFormSubmissionStatus,
  t: (key: string) => string
) {
  switch (status) {
    case 'SUBMITTED':
      return t('status.submitted');
    case 'DRAFT':
      return t('status.draft');
    default:
      return t('status.pending');
  }
}

function formatSimpleDate(value?: string | null) {
  if (!value) return '-';
  return formatPreferredDate(value) || '-';
}

function inferPriority(item: DspFormTemplateListItem) {
  const status = resolveStatus(item);
  if (status === 'PENDING') return 'high';
  if (status === 'DRAFT') return 'medium';
  return 'low';
}

function formatClientName(item: DspFormTemplateListItem): string | null {
  if (!item.client) return null;
  const name = [item.client.firstName, item.client.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  return name || null;
}

function formRowKey(item: DspFormTemplateListItem): string {
  if (item.submissionId) {
    return item.submissionId;
  }
  return `${item.template.id}-${item.publishedVersion.id}`;
}

function isCarePlanItem(item: DspFormTemplateListItem): boolean {
  return item.template.templateType === 'CARE_PLAN';
}

function formCardIconClass(status: AssignedFormSubmissionStatus) {
  switch (status) {
    case 'SUBMITTED':
      return dspFormsTokens.formCardIconSubmitted;
    case 'DRAFT':
      return dspFormsTokens.formCardIconDraft;
    default:
      return dspFormsTokens.formCardIconPending;
  }
}

const AssignedFormsList = ({
  forms,
  isLoading,
  isError = false,
  onRetry,
  filter,
  onFilterChange,
  onOpenForm,
  onViewSubmission,
  headerAction
}: AssignedFormsListProps) => {
  const { t } = useTranslation('forms');
  const { filterOptions, statusFilterOptions, priorityFilterOptions } =
    useAssignedFormsFilterOptions();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OptionTypeGlobal>(
    statusFilterOptions[0]
  );
  const [priorityFilter, setPriorityFilter] = useState<OptionTypeGlobal>(
    priorityFilterOptions[0]
  );
  const [page, setPage] = useState(1);

  const pendingCount = forms.filter(
    (item) => resolveStatus(item) === 'PENDING'
  ).length;
  const submittedCount = forms.filter(
    (item) => resolveStatus(item) === 'SUBMITTED'
  ).length;

  const visibleForms = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return forms.filter((item) => {
      const status = resolveStatus(item);
      const clientName = formatClientName(item)?.toLowerCase() ?? '';
      const activeStatus =
        statusFilter.value === 'all' || status === statusFilter.value;
      const activePriority =
        priorityFilter.value === 'all' ||
        inferPriority(item) === priorityFilter.value;
      const activeTab = filter === 'all' || status === filter;
      const activeSearch =
        normalizedSearch.length === 0 ||
        String(item.template.name ?? '')
          .toLowerCase()
          .includes(normalizedSearch) ||
        String(item.template.description ?? '')
          .toLowerCase()
          .includes(normalizedSearch) ||
        clientName.includes(normalizedSearch);

      return activeStatus && activePriority && activeTab && activeSearch;
    });
  }, [filter, forms, priorityFilter, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleForms.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedForms = visibleForms.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const summaryTiles = [
    {
      label: t('stats.pending'),
      value: pendingCount,
      icon: 'clock' as const,
      iconClass: 'stroke-[#E8C125]'
    },
    {
      label: t('stats.submitted'),
      value: submittedCount,
      icon: 'circlecheckmark' as const,
      iconClass: 'stroke-dsp-link'
    },
    {
      label: t('stats.totalForm'),
      value: forms.length,
      icon: 'filetext' as const,
      iconClass: 'stroke-grey500'
    }
  ];

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter(statusFilterOptions[0]);
    setPriorityFilter(priorityFilterOptions[0]);
    onFilterChange('all');
    setPage(1);
  };

  return (
    <div className={dspFormsTokens.pageRoot}>
      <div className={dspFormsTokens.pageHeader}>
        {headerAction ? (
          <div className="flex shrink-0 justify-end">{headerAction}</div>
        ) : null}

        <div className="mb-[12px] flex shrink-0 items-center justify-between gap-[10px] md:mb-[20px] md:rounded-[8px] md:border md:border-mediumDarkBorder md:bg-white md:p-[20px] dark:border-base200 dark:bg-base400">
          {/* <div className={dspFormsTokens.summaryIconTile}>
            <Icon
              name="filetext"
              className={clsx(dspFormsTokens.summaryIcon, 'text-dsp-link')}
              svgWrapperClass={dspFormsTokens.summaryIcon}
            />
          </div> */}
          <div className="shrink-0 hidden md:block">
            <p className="text-[18px] font-semibold text-grey500">
              {t('title')}
            </p>
            <p className="text-[12px] font-normal text-grey500">
              {t('subtitle')}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 w-full md:gap-1 md:w-[390px] md:max-w-full">
            {summaryTiles.map((tile) => (
              <div
                key={tile.label}
                className={dspFormsTokens.summaryStatTile}
              >
                <Icon
                  name={tile.icon}
                  className={clsx(
                    dspFormsTokens.summaryStatIcon,
                    tile.iconClass
                  )}
                />
                <div className="min-w-0">
                  <p className="text-[16px] font-bold leading-none grey500">
                    {tile.value}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-grey400 mt-1">
                    {tile.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={dspFormsTokens.filtersPanel}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-grey500">
              <Icon
                name="filter"
                strokeWidth="2"
                className="size-[16px] stroke-grey500"
              />
              <span className="inline-block">{t('filters.title')}</span>
            </div>
            <div className="inline-flex items-center gap-[14px]">
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer text-[12px] text-grey500 font-semibold hover:underline"
              >
                {t('filters.clearAll')}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-[12px]">
            <div className="relative">
              <Icon
                name="search"
                className="size-[18px] stroke-grey500 absolute top-[50%] translate-y-[-50%] left-[8px]"
              />
              <input
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setPage(1);
                }}
                placeholder={t('filters.search')}
                className="inputRG pl-[30px]!"
              />
            </div>
            <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2">
              <DspFormsFilterSelect
                label={t('filters.status')}
                options={statusFilterOptions}
                value={statusFilter}
                onChange={(value) => {
                  setStatusFilter(value);
                  setPage(1);
                }}
                placeholder={t('filters.allStatus')}
              />
              <DspFormsFilterSelect
                label={t('filters.priority')}
                options={priorityFilterOptions}
                value={priorityFilter}
                onChange={(value) => {
                  setPriorityFilter(value);
                  setPage(1);
                }}
                placeholder={t('filters.allPriorities')}
              />
            </div>
          </div>
        </div>

        <div className={dspFormsTokens.tabsRow}>
          {filterOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onFilterChange(option.value);
                setPage(1);
              }}
              className={clsx(
                'relative min-h-[34px] cursor-pointer text-[12px] text-grey500 px-[18px] py-[6px]',
                filter === option.value ? 'font-semibold' : ''
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                {option.label}
                {option.value === 'PENDING' && (
                  <span
                    data-testid="forms-pending-badge"
                    className="inline-flex items-center justify-center min-w-[16px] min-h-[16px] pt-[2px] rounded-[50px] text-[8px] font-medium leading-[8px] bg-[#FFF6E7] text-[#E8C125] dark:bg-surface"
                  >
                    {String(pendingCount).padStart(2, '0')}
                  </span>
                )}
                {option.value === 'SUBMITTED' && submittedCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] min-h-[16px] pt-[2px] rounded-[50px] text-[8px] font-medium leading-[8px] bg-peach-50 text-dsp-link dark:bg-surface">
                    {String(submittedCount).padStart(2, '0')}
                  </span>
                )}
              </span>
              {filter === option.value ? (
                <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-dsp-cta" />
              ) : (
                <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-transparent" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className={dspFormsTokens.listScroll}>
        <div className={dspFormsTokens.listInner}>
          {isLoading && <DspFormListSkeleton count={4} />}

          {!isLoading && isError && (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-xl border border-mediumDarkBorder bg-card p-8 text-center text-sm text-grey500"
            >
              <p>{t('loadError.message')}</p>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className={dspFormsTokens.startFormButton}
                >
                  {t('loadError.retry')}
                </button>
              ) : null}
            </div>
          )}

          {!isLoading && !isError && paginatedForms.length === 0 && (
            <div className="rounded-xl border border-mediumDarkBorder bg-card p-8 text-center text-sm text-grey500">
              {forms.length === 0 ? t('empty.noneAssigned') : t('empty.noMatch')}
            </div>
          )}

          {!isLoading &&
            !isError &&
            paginatedForms.map((item) => {
            const status = resolveStatus(item);
            const carePlan = isCarePlanItem(item);
            const clientName = formatClientName(item);
            const dateLabel =
              status === 'SUBMITTED'
                ? t('submittedOn', { date: formatDate(item.submittedAt) })
                : t('assignedOn', {
                    date: formatSimpleDate(item.publishedVersion.publishedAt)
                  });

            return (
              <div
                key={formRowKey(item)}
                // className={dspFormsTokens.formCard}
                className="relative z-0 shrink-0 rounded-[8px] border border-mediumDarkBorder bg-white p-4 dark:border-transparent dark:bg-base400"
              >
                <div className="flex flex-col md:flex-row md:items-stretch justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex gap-[10px]">
                      <Icon
                        name="filetext"
                        // className={dspFormsTokens.formCardIcon}
                        strokeWidth="2"
                        className={clsx(
                          dspFormsTokens.formCardIcon,
                          formCardIconClass(status)
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap w-full mb-1 gap-1">
                          <p className="text-[12px] font-semibold text-grey500 truncate mr-1">
                            {item.template.name}
                          </p>
                          <span className="inline-block text-[8px] font-semibold text-grey500 relative top-0.5">
                            v{item.publishedVersion.version}.0
                          </span>
                          {carePlan ? (
                            <span className="inline-flex items-center rounded-md bg-sky-100 text-sky-800 border border-sky-200/60 px-1.5 py-0.5 text-[8px] font-semibold leading-[8px] dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30">
                              {t('typeOptions.carePlan')}
                            </span>
                          ) : null}
                        </div>
                        {clientName ? (
                          <p className="text-[10px] font-semibold text-grey500 mb-0.5">
                            {t('carePlanForClient', { name: clientName })}
                          </p>
                        ) : null}
                        <div className="inline-flex flex-wrap text-[10px] text-grey500">
                          <span className="inline-block">
                            {carePlan
                              ? t('carePlanSubmittedByAdmin')
                              : t('assignedBy')}
                          </span>
                          {!carePlan ? (
                            <span className="inline-block">
                              {item.template.description ??
                                t('defaultDescription')}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-x-1 gap-y-1">
                          <div
                            data-testid="form-card-meta"
                            className={dspFormsTokens.formCardMeta}
                          >
                            <span className="inline-block">{dateLabel}</span>
                            {!carePlan ? (
                              <>
                                {' '}
                                <span
                                  aria-hidden="true"
                                  className="inline-block"
                                >
                                  •
                                </span>{' '}
                                <span className="inline-block">{t('due')}</span>
                              </>
                            ) : null}
                          </div>
                          <span
                            className={clsx(
                              'inline-flex items-center shrink-0 rounded-md text-[8px] pt-[4px] pb-[2px] px-[7px] leading-[8px] font-medium',
                              statusBadgeClass(status)
                            )}
                          >
                            {statusLabel(status, t)}
                          </span>
                        </div>
                      </div>
                      <div className="inline-flex flex-col gap-[6px]">
                        <Icon
                          name="ellipsisVertical"
                          strokeWidth="2"
                          className="w-[20px] h-[24px] p-0.5 rounded-[4px] stroke-grey500 cursor-pointer ml-auto hover:bg-grey100 dark:hover:bg-base500"
                        />
                        <div className="">
                          {status === 'SUBMITTED' || carePlan ? (
                            <button
                              type="button"
                              onClick={() => onViewSubmission(item)}
                              className={dspFormsTokens.viewSubmissionButton}
                            >
                              {t('viewSubmission')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenForm(item)}
                              className={dspFormsTokens.startFormButton}
                            >
                              <span className="inline-block">
                                {t('startForm')}
                              </span>
                              <Icon
                                name="chevronDown"
                                strokeWidth="2"
                                className="size-[14px] -rotate-90 stroke-[#ffffff] shrink-0 ml-1"
                              />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Action Column */}
                  {/* <div className="hidden md:flex flex-col items-end justify-end gap-2 w-[150px] shrink-0 py-0.5">
                    <span
                      className={clsx(
                        'inline-flex rounded-md px-2.5 py-0.5 text-[10px] font-medium',
                        statusBadgeClass(status)
                      )}
                    >
                      {statusLabel(status, t)}
                    </span>
                    {status === 'SUBMITTED' ? (
                      <button
                        type="button"
                        onClick={() => onViewSubmission(item)}
                        className={dspFormsTokens.viewSubmissionButton}
                      >
                        {t('viewSubmission')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenForm(item)}
                        className={dspFormsTokens.startFormButton}
                      >
                        <span>{t('startForm')}</span>
                        <Icon
                          name="nextarrow"
                          className="h-3 w-3"
                          svgWrapperClass="h-3 w-3"
                        />
                      </button>
                    )}
                  </div> */}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        data-testid="forms-pagination"
        className={clsx(
          dspFormsTokens.paginationBar,
          dspFormsTokens.paginationFabClearance,
          'flex flex-wrap items-center justify-between gap-2 text-[10px]'
        )}
      >
        <p className="text-[12px] font-medium text-grey500">
          {t('pagination.showing')}{' '}
          <span className="font-medium">
            {visibleForms.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
          </span>{' '}
          {t('pagination.to')}{' '}
          <span className="font-medium">
            {Math.min(currentPage * PAGE_SIZE, visibleForms.length)}
          </span>{' '}
          {t('pagination.of')}{' '}
          <span className="font-medium">{visibleForms.length}</span>{' '}
          {t('pagination.items')}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            className="inline-flex items-center justify-center size-[24px] p-0.75 border border-mediumDarkBorder rounded-[5px] bg-white dark:bg-transparent dark:border-transparent"
            aria-label={t('pagination.previousPage')}
          >
            <Icon
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              name="chevronDown"
              strokeWidth="2"
              className={`size-full stroke-grey500 rotate-90 ${currentPage <= 1 && 'opacity-50 pointer-events-none'} dark:stroke-[#ffffff]`}
            />
          </button>
          {Array.from({ length: totalPages }).map((_, index) => {
            const pageNumber = index + 1;
            return (
              <span key={pageNumber} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  className={clsx(
                    'size-[24px] text-[10px] font-medium rounded-[5px]',
                    currentPage === pageNumber
                      ? 'border border-primary bg-primary text-[#ffffff]'
                      : 'border border-mediumDarkBorder text-grey500 hover:bg-grey100'
                  )}
                >
                  {pageNumber}
                </button>
              </span>
            );
          })}
          <button
            className="inline-flex items-center justify-center size-[24px] p-0.75 border border-mediumDarkBorder rounded-[5px] bg-white dark:bg-transparent dark:border-transparent"
            aria-label={t('pagination.nextPage')}
          >
            <Icon
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              name="chevronDown"
              strokeWidth="2"
              className={`size-full stroke-grey500 -rotate-90 ${currentPage >= totalPages && 'opacity-50 pointer-events-none'} dark:stroke-[#ffffff]`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssignedFormsList;
