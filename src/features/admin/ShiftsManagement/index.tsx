import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { visitsQueryKeyMap } from '@api/common/visits.queryKey';
import {
  useApproveVisit,
  useFetchAllVisits,
  useRejectVisit
} from '@api/newShift';
import { useOfflineClockEvents } from '@api/offlineClock';
import { OFFLINE_CLOCK_EVENT_STATUS } from '@api/types/offlineClock.dto';
import {
  USER_ROLE,
  UserDTO,
  effectiveAdminPortalRoleSlug
} from '@api/types/user.dto';
import {
  AllVisitsResponse,
  type eXPRESServiceClassification
} from '@api/types/visits.dto';
import { useGetUserList } from '@api/user';
import { SHIFT_STATUS } from '@constant/index';
import { actionItemQueryKeyMap } from '@features/admin/ActionCenter/api/query-keys';
import CompletedShiftsModal from '@features/admin/Users/CompletedShiftsModal';
import UploadShiftFormsModal from '@features/admin/Users/UploadShiftFormsModal';
import { formatDate, formatDateTime12Hour } from '@helper/dateUtils';
import { combineName, handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import { ColumnDef, type SortingState } from '@tanstack/react-table';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import EditDateOfServiceModal from './EditDateOfServiceModal';
import OfflineClockBadge from './OfflineClockBadge';
import { collectPendingOfflineVisitIds } from './offlineClockDisplay';
import { formatTotalHoursUsedCell } from './shiftHoursDisplay';
import {
  canBulkApproveOrKickBack,
  canSelectShift,
  getClassificationLabel,
  getEffectiveServiceClassification,
  getShiftAiReviewEscalatedAt,
  getShiftStatusBadge,
  getStatusesForTab,
  resolveEffectiveShiftStatus,
  APPROVAL_SERVICE_CLASSIFICATION_OPTIONS,
  SHIFT_GRID_PAGE_SIZE,
  SHIFT_GRID_PAGE_SIZE_OPTIONS,
  SHIFT_MANAGEMENT_COLUMNS,
  SHIFT_PAGE_SIZE,
  type ShiftStatusTabId
} from './shiftManagementShared';
import ShiftsFilterPanel, {
  emptyShiftsFilterValues,
  type ShiftsFilterValues
} from './ShiftsFilterPanel';
import ShiftsGridView from './ShiftsGridView';

interface ShiftsPageLocationState {
  openShiftDetail?: boolean;
  dspId?: string;
  visitId?: string;
  dspName?: string;
  initialTab?: ShiftStatusTabId;
}

const resolveDateOfServiceEditValue = (shift: Partial<AllVisitsResponse>) => {
  const raw = shift.dateOfService || shift.scheduledStartAt || shift.startedAt;
  return raw ? moment(String(raw)).format('YYYY-MM-DD') : '';
};

const buildStatusFilter = (
  tab: ShiftStatusTabId,
  filterStatus: string | undefined
): string[] => {
  const tabStatuses = getStatusesForTab(tab);
  if (!filterStatus) return tabStatuses;
  return tabStatuses.includes(filterStatus) ? [filterStatus] : [];
};

const ShiftsManagement = () => {
  const { t } = useTranslation(['shiftsManagement', 'common']);
  const workPerm = usePermission('WORK');
  const billingPerm = usePermission('BILLING');
  const filesPerm = usePermission('FILES');
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const authUser = useSelector(currentUser);
  const userRole = authUser?.role?.slug;
  const effectiveRole = effectiveAdminPortalRoleSlug(userRole);
  const canEditDateOfService =
    effectiveRole === USER_ROLE.ADMIN || effectiveRole === USER_ROLE.SUPERADMIN;

  const [activeTab, setActiveTab] = useState<ShiftStatusTabId>('ALL');
  const [isListView, setIsListView] = useState(false);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(SHIFT_GRID_PAGE_SIZE);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState<ShiftsFilterValues>(
    emptyShiftsFilterValues()
  );
  const [committedFilters, setCommittedFilters] = useState<ShiftsFilterValues>(
    emptyShiftsFilterValues()
  );
  const [selectedRows, setSelectedRows] = useState<
    Record<string, Partial<AllVisitsResponse>>
  >({});
  const [detailModal, setDetailModal] = useState<{
    dspId: string;
    dspName: string;
    visitId: string;
  } | null>(null);
  const [dateEditShift, setDateEditShift] =
    useState<Partial<AllVisitsResponse> | null>(null);
  const [isBulkApproveOpen, setIsBulkApproveOpen] = useState(false);
  const [isBulkRejectOpen, setIsBulkRejectOpen] = useState(false);
  const [bulkClassification, setBulkClassification] =
    useState<eXPRESServiceClassification | null>(null);
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [isBulkWorking, setIsBulkWorking] = useState(false);
  const [sorting, setSorting] = useState<{ id: string; desc: boolean }[]>([]);
  const [isSelectUploadDspOpen, setIsSelectUploadDspOpen] = useState(false);
  const [uploadDspOption, setUploadDspOption] =
    useState<OptionTypeGlobal | null>(null);
  const [uploadDspId, setUploadDspId] = useState<string | null>(null);

  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const { mutateAsync: approveVisit } = useApproveVisit({ showToast: false });
  const { mutateAsync: rejectVisit } = useRejectVisit({ showToast: false });

  const { data: dspListData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 1000
  });
  const dspOptions = useMemo(
    () =>
      dspListData?.rows
        ?.map((user: Partial<UserDTO>) => ({
          label: combineName({ names: [user.firstName, user.lastName] }),
          value: user.id!
        }))
        .filter((option) => Boolean(option.value)) ?? [],
    [dspListData?.rows]
  );

  useEffect(() => {
    const state = location.state as ShiftsPageLocationState | null;
    if (!state) return;
    if (state.initialTab) {
      setActiveTab(state.initialTab);
    }
    if (state.openShiftDetail && state.dspId && state.visitId) {
      setDetailModal({
        dspId: state.dspId,
        visitId: state.visitId,
        dspName: state.dspName?.trim() ? state.dspName : 'DSP'
      });
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const statusFilterConflict = useMemo(() => {
    const filterStatus = committedFilters.status?.value;
    if (!filterStatus) return false;
    return !getStatusesForTab(activeTab).includes(filterStatus);
  }, [activeTab, committedFilters.status?.value]);

  const queryParams = useMemo(() => {
    const statusList = buildStatusFilter(
      activeTab,
      committedFilters.status?.value
    );
    const params: Record<string, unknown> = {
      page: pageIndex,
      limit: pageSize,
      sortColumn: sorting[0]?.id ?? 'createdAt',
      sortOrder: sorting[0] ? (sorting[0].desc ? 'DESC' : 'ASC') : 'DESC',
      includeFormSubmissions: true,
      columns: [...SHIFT_MANAGEMENT_COLUMNS]
    };
    if (statusList.length) {
      params['status[]'] = statusList;
    }
    if (committedFilters.dspId?.value) {
      params['dspId[]'] = [committedFilters.dspId.value];
    }
    if (committedFilters.clientId?.value) {
      params['clientId[]'] = [committedFilters.clientId.value];
    }
    if (committedFilters.classification?.value) {
      params['classification[]'] = [committedFilters.classification.value];
    }
    if (committedFilters.startDate) {
      params.startDate = moment(committedFilters.startDate).format(
        'YYYY-MM-DD'
      );
    }
    if (committedFilters.endDate) {
      params.endDate = moment(committedFilters.endDate).format('YYYY-MM-DD');
    }
    return params;
  }, [activeTab, committedFilters, pageIndex, pageSize, sorting]);

  const handleSortingChange = useCallback((nextSorting: SortingState) => {
    setSorting(nextSorting);
    setPageIndex(1);
  }, []);

  const { data: listPayload, isLoading } = useFetchAllVisits(
    workPerm.canView && !statusFilterConflict,
    queryParams
  );

  const rows = useMemo(() => {
    if (statusFilterConflict) return [];
    return ((listPayload as { rows?: Partial<AllVisitsResponse>[] } | undefined)
      ?.rows ?? []) as Partial<AllVisitsResponse>[];
  }, [listPayload, statusFilterConflict]);
  const total = statusFilterConflict
    ? 0
    : ((listPayload as { total?: number } | undefined)?.total ?? rows.length);

  const { data: pendingOfflineEvents } = useOfflineClockEvents(
    { status: OFFLINE_CLOCK_EVENT_STATUS.PENDING_REVIEW },
    workPerm.canView
  );
  const pendingOfflineVisitIds = useMemo(
    () => collectPendingOfflineVisitIds(pendingOfflineEvents),
    [pendingOfflineEvents]
  );

  const selectedShiftList = useMemo(
    () => Object.values(selectedRows),
    [selectedRows]
  );
  const selectedApprovable = selectedShiftList.filter(canBulkApproveOrKickBack);
  const selectedRejectable = selectedApprovable;
  const selectedIneligibleCount =
    selectedShiftList.length - selectedApprovable.length;
  const hasShiftSelection = selectedShiftList.length > 0;
  const canBulkApproveAction = selectedApprovable.length > 0;
  const canBulkKickBackAction = selectedRejectable.length > 0;
  const bulkActionDisabledClass =
    'opacity-40! text-muted-foreground! border-border! bg-muted/30! cursor-not-allowed hover:border-border! hover:bg-muted/30! hover:translate-y-0! dark:hover:bg-muted/30!';

  const selectableRows = useMemo(
    () => rows.filter((row) => row.id && canSelectShift(row)),
    [rows]
  );
  const allSelectableSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => row.id && selectedRows[row.id]);
  const hasSelectableRows = selectableRows.length > 0;

  const toggleSelectAll = useCallback(
    (checked: boolean) => {
      setSelectedRows((prev) => {
        const next = { ...prev };
        selectableRows.forEach((row) => {
          if (!row.id) return;
          if (checked) next[row.id] = row;
          else delete next[row.id];
        });
        return next;
      });
    },
    [selectableRows]
  );

  const openUploadShiftForms = useCallback(() => {
    const filteredDspId = committedFilters.dspId?.value;
    if (filteredDspId) {
      setUploadDspId(filteredDspId);
      return;
    }
    setUploadDspOption(null);
    setIsSelectUploadDspOpen(true);
  }, [committedFilters.dspId?.value]);

  const openShiftDetail = useCallback((shift: Partial<AllVisitsResponse>) => {
    if (!shift.id || !shift.dsp?.id) return;
    const dspName =
      combineName({
        names: [shift.dsp.firstName, shift.dsp.lastName]
      }) || 'DSP';
    setDetailModal({
      dspId: shift.dsp.id,
      dspName,
      visitId: shift.id
    });
  }, []);

  const invalidateShiftQueries = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: visitsQueryKeyMap.allVisits()
    });
    await queryClient.invalidateQueries({
      queryKey: [actionItemQueryKeyMap.list()[0]]
    });
  }, [queryClient]);

  const handleBulkApprove = async () => {
    if (!selectedApprovable.length) return;
    setIsBulkWorking(true);
    try {
      for (const shift of selectedApprovable) {
        if (!shift.id) continue;
        try {
          await approveVisit({
            id: shift.id,
            ...(bulkClassification
              ? { serviceClassification: bulkClassification }
              : {})
          });
        } catch (error) {
          handleAxiosError(error);
        }
      }
      setSelectedRows({});
      setIsBulkApproveOpen(false);
      setBulkClassification(null);
      await invalidateShiftQueries();
    } finally {
      setIsBulkWorking(false);
    }
  };

  const handleBulkReject = async () => {
    const reason = bulkRejectReason.trim();
    if (!reason || !selectedRejectable.length) return;
    setIsBulkWorking(true);
    try {
      for (const shift of selectedRejectable) {
        if (!shift.id) continue;
        try {
          await rejectVisit({ id: shift.id, reason });
        } catch (error) {
          handleAxiosError(error);
        }
      }
      setSelectedRows({});
      setIsBulkRejectOpen(false);
      setBulkRejectReason('');
      await invalidateShiftQueries();
    } finally {
      setIsBulkWorking(false);
    }
  };

  const columns = useMemo<ColumnDef<Partial<AllVisitsResponse>>[]>(
    () => [
      {
        id: 'select',
        header: () =>
          hasSelectableRows ? (
            <CheckboxField
              id="shifts-select-all"
              isChecked={allSelectableSelected}
              onChange={(event) => toggleSelectAll(event.target.checked)}
            />
          ) : null,
        cell: ({ row }) => {
          const id = row.original.id;
          if (!id || !canSelectShift(row.original)) return null;
          return (
            <div
              className="inline-flex"
              onClick={(event) => event.stopPropagation()}
            >
              <CheckboxField
                id={`shift-row-${id}`}
                isChecked={Boolean(selectedRows[id])}
                onChange={(event) => {
                  setSelectedRows((prev) => {
                    const next = { ...prev };
                    if (event.target.checked) next[id] = row.original;
                    else delete next[id];
                    return next;
                  });
                }}
              />
            </div>
          );
        },
        enableSorting: false
      },
      {
        id: 'dsp',
        accessorKey: 'dsp',
        header: t('columns.dsp'),
        enableSorting: true,
        cell: ({ row }) => {
          const dsp = row.original.dsp;
          return (
            <div className="flex items-center gap-2.5 min-w-[160px]">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full">
                <Image
                  imgPath=""
                  className="h-full w-full"
                  firstName={dsp?.firstName}
                  lastName={dsp?.lastName}
                  initialClassName="text-sm!"
                />
              </div>
              <span className="font-medium text-foreground">
                {combineName({
                  names: [dsp?.firstName, dsp?.lastName]
                }) || '—'}
              </span>
            </div>
          );
        }
      },
      {
        id: 'patient',
        accessorKey: 'patient',
        header: t('columns.client'),
        enableSorting: true,
        cell: ({ row }) => {
          const patient = row.original.patient;
          return (
            <div className="flex items-center gap-2.5 min-w-[160px]">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full">
                <Image
                  imgPath=""
                  className="h-full w-full"
                  firstName={patient?.firstName}
                  lastName={patient?.lastName}
                  initialClassName="text-sm!"
                />
              </div>
              <span className="font-medium text-foreground">
                {combineName({
                  names: [patient?.firstName, patient?.lastName]
                }) || '—'}
              </span>
            </div>
          );
        }
      },
      {
        id: 'startedAt',
        accessorKey: 'startedAt',
        header: t('columns.start'),
        enableSorting: true,
        cell: ({ row }) =>
          row.original.startedAt
            ? formatDateTime12Hour(row.original.startedAt)
            : '—'
      },
      {
        id: 'endedAt',
        accessorKey: 'endedAt',
        header: t('columns.end'),
        enableSorting: true,
        cell: ({ row }) =>
          row.original.endedAt
            ? formatDateTime12Hour(row.original.endedAt)
            : '—'
      },
      {
        id: 'dateOfService',
        header: t('dateOfService.label'),
        enableSorting: false,
        cell: ({ row }) => {
          const shift = row.original;
          const raw =
            shift.dateOfService || shift.scheduledStartAt || shift.startedAt;
          const label = raw ? formatDate(String(raw)) : '—';
          const canEditThisDate =
            canEditDateOfService &&
            resolveEffectiveShiftStatus(shift) !== SHIFT_STATUS.RUNNING;
          return (
            <div className="flex items-center gap-1.5">
              <span>{label}</span>
              {canEditThisDate ? (
                <button
                  type="button"
                  className="shrink-0 rounded-lg p-1 transition-colors hover:bg-muted/80"
                  onClick={(event) => {
                    event.stopPropagation();
                    setDateEditShift(shift);
                  }}
                  title={t('dateOfService.editHint')}
                  aria-label={t('dateOfService.editHint')}
                >
                  <Icon
                    name="edit"
                    className="icon-wrapper h-3.5 w-3.5 text-muted-foreground"
                  />
                </button>
              ) : null}
            </div>
          );
        }
      },
      {
        id: 'totalHours',
        header: t('columns.totalHours'),
        enableSorting: true,
        cell: ({ row }) => formatTotalHoursUsedCell(row.original)
      },
      {
        id: 'classification',
        header: t('columns.classification'),
        cell: ({ row }) => (
          <span className="text-sm text-foreground">
            {getClassificationLabel(
              getEffectiveServiceClassification(row.original)
            )}
          </span>
        )
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: t('columns.status'),
        enableSorting: true,
        cell: ({ row }) => {
          const status = resolveEffectiveShiftStatus(row.original);
          const statusBadge = getShiftStatusBadge(
            status,
            getShiftAiReviewEscalatedAt(row.original)
          );
          const statusLabel =
            statusBadge.key === 'raw'
              ? statusBadge.rawLabel || status
              : t(`status.${statusBadge.key}`);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusBadge.className}`}
              >
                {statusLabel}
              </span>
              {row.original.id &&
              pendingOfflineVisitIds.has(row.original.id) ? (
                <OfflineClockBadge />
              ) : null}
            </div>
          );
        }
      },
      {
        id: 'actions',
        header: t('columns.action'),
        cell: ({ row }) => (
          <button
            type="button"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={(event) => {
              event.stopPropagation();
              openShiftDetail(row.original);
            }}
            aria-label={t('actions.view')}
          >
            <Icon name="eye" className="icon-wrapper h-4 w-4" />
          </button>
        ),
        enableSorting: false
      }
    ],
    [
      allSelectableSelected,
      canEditDateOfService,
      hasSelectableRows,
      openShiftDetail,
      pendingOfflineVisitIds,
      selectedRows,
      t,
      toggleSelectAll
    ]
  );

  const tabs: { id: ShiftStatusTabId; label: string }[] = [
    { id: 'ALL', label: t('tabs.all') },
    { id: 'COMPLETED', label: t('tabs.completed') },
    { id: 'APPROVED', label: t('tabs.approved') },
    { id: 'IN_PROGRESS', label: t('tabs.inProgress') },
    { id: 'REJECTED', label: t('tabs.rejected') }
  ];

  const activeFilterCount = [
    committedFilters.dspId,
    committedFilters.clientId,
    committedFilters.classification,
    committedFilters.status,
    committedFilters.startDate,
    committedFilters.endDate
  ].filter(Boolean).length;

  useEffect(() => {
    if (statusFilterConflict) {
      setSelectedRows({});
    }
  }, [statusFilterConflict]);

  if (!workPerm.canView) {
    return (
      <div className="page-stack py-10 text-center text-sm text-muted-foreground">
        {t('empty')}
      </div>
    );
  }

  return (
    <div className="page-stack pb-28 md:pb-6">
      <section className="rounded-2xl border border-border bg-card p-4 sm:px-5 sm:py-4 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              {t('pageTitle')}
            </h2>
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setPageIndex(1);
                      setSelectedRows({});
                    }}
                    className={clsx(
                      'rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
                      isActive
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/40'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {filesPerm.canCreate ? (
              <Button
                variant="filled"
                title={t('actions.uploadShiftForms')}
                onClick={openUploadShiftForms}
                className="rounded-lg"
              />
            ) : null}
            {billingPerm.canEdit ? (
              <>
                <Button
                  variant="outline"
                  title={t('bulk.approve')}
                  onClick={() => {
                    if (!canBulkApproveAction) return;
                    setIsBulkApproveOpen(true);
                  }}
                  isDisabled={!hasShiftSelection || !canBulkApproveAction}
                  className={clsx(
                    'rounded-lg',
                    (!hasShiftSelection || !canBulkApproveAction) &&
                      bulkActionDisabledClass
                  )}
                />
                <Button
                  variant="outline"
                  title={t('bulk.kickBack')}
                  onClick={() => {
                    if (!canBulkKickBackAction) return;
                    setIsBulkRejectOpen(true);
                  }}
                  isDisabled={!hasShiftSelection || !canBulkKickBackAction}
                  className={clsx(
                    'rounded-lg',
                    (!hasShiftSelection || !canBulkKickBackAction) &&
                      bulkActionDisabledClass
                  )}
                />
                <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
              </>
            ) : null}
            <ViewModeToggle
              isListView={isListView}
              onSelectGrid={() => {
                if (!isListView) return;
                setIsListView(false);
                setPageSize(SHIFT_GRID_PAGE_SIZE);
                setPageIndex(1);
              }}
              onSelectList={() => {
                if (isListView) return;
                setIsListView(true);
                setPageSize(SHIFT_PAGE_SIZE);
                setPageIndex(1);
              }}
            />
            <div className="relative">
              <Button
                buttonRef={filterButtonRef}
                variant="outline"
                title={t('filters.filter')}
                icon={<Icon name="filter" className="icon-wrapper h-4 w-4" />}
                isIconFirst
                onClick={() => setIsFilterOpen((open) => !open)}
                className="rounded-lg border-primary text-primary"
              />
              {activeFilterCount > 0 ? (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
              <ShiftsFilterPanel
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                draft={filterDraft}
                onDraftChange={setFilterDraft}
                onApply={() => {
                  setCommittedFilters(filterDraft);
                  setPageIndex(1);
                  setIsFilterOpen(false);
                }}
                onClear={() => {
                  const cleared = emptyShiftsFilterValues();
                  setFilterDraft(cleared);
                  setCommittedFilters(cleared);
                  setPageIndex(1);
                  setIsFilterOpen(false);
                }}
                anchorRef={filterButtonRef}
              />
            </div>
          </div>
        </div>

        {billingPerm.canEdit &&
        selectedShiftList.length > 0 &&
        selectedIneligibleCount > 0 ? (
          <p className="mt-2 text-xs text-muted-foreground lg:text-right">
            {t('bulk.selectionHint', { skipped: selectedIneligibleCount })}
          </p>
        ) : null}

        {isListView ? (
          <Table
            data={rows}
            columns={columns}
            className="mt-3 w-full"
            theadClassName="bg-muted/40 border-b border-border"
            tbodyRowClassName="bg-card hover:bg-muted/30 border-b border-border last:border-b-0"
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
            pageIndex={pageIndex}
            pageSize={pageSize}
            totalCount={total}
            isLoading={isLoading}
            pagination
            sorting={sorting}
            setSorting={setSorting}
            onSortingChange={handleSortingChange}
            onRowClick={openShiftDetail}
          />
        ) : (
          <>
            <div className="mt-3">
              <ShiftsGridView
                rows={rows}
                pendingOfflineVisitIds={pendingOfflineVisitIds}
                selectedIds={Object.fromEntries(
                  Object.keys(selectedRows).map((id) => [id, true])
                )}
                onToggleRow={(shift, checked) => {
                  if (!shift.id || !canSelectShift(shift)) return;
                  setSelectedRows((prev) => {
                    const next = { ...prev };
                    if (checked) next[shift.id!] = shift;
                    else delete next[shift.id!];
                    return next;
                  });
                }}
                allSelectableSelected={allSelectableSelected}
                hasSelectableRows={hasSelectableRows}
                onToggleSelectAll={toggleSelectAll}
                onView={openShiftDetail}
                onEditDateOfService={(shift) => setDateEditShift(shift)}
                canEditDateOfService={canEditDateOfService}
                isLoading={isLoading}
                skeletonCount={pageSize}
              />
            </div>
            <ServerListPagination
              enabled
              isLoading={isLoading}
              totalCount={total}
              pageIndex={pageIndex}
              pageSize={pageSize}
              onPageChange={setPageIndex}
              onPageSizeChange={setPageSize}
              pageSizeOptions={SHIFT_GRID_PAGE_SIZE_OPTIONS}
            />
          </>
        )}
      </section>

      {detailModal ? (
        <CompletedShiftsModal
          isOpen
          onClose={() => setDetailModal(null)}
          dspId={detailModal.dspId}
          dspName={detailModal.dspName}
          initialShiftId={detailModal.visitId}
        />
      ) : null}

      <EditDateOfServiceModal
        isOpen={Boolean(dateEditShift?.id)}
        shiftId={dateEditShift?.id ?? null}
        initialDateIso={
          dateEditShift ? resolveDateOfServiceEditValue(dateEditShift) : ''
        }
        onClose={() => setDateEditShift(null)}
      />

      <Modal
        id="select-upload-dsp-modal"
        isOpen={isSelectUploadDspOpen}
        onClose={() => {
          setIsSelectUploadDspOpen(false);
          setUploadDspOption(null);
        }}
        title={t('actions.selectDspForUpload')}
        width="sm"
        contentClassName="overflow-visible"
        footer={
          <div className="flex w-full justify-end gap-3">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setIsSelectUploadDspOpen(false);
                setUploadDspOption(null);
              }}
            />
            <Button
              variant="filled"
              title={t('actions.continueUpload')}
              onClick={() => {
                if (!uploadDspOption?.value) return;
                setIsSelectUploadDspOpen(false);
                setUploadDspId(uploadDspOption.value);
              }}
              isDisabled={!uploadDspOption?.value}
            />
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('actions.selectDspForUploadDescription')}
        </p>
        <div className="pt-4 pb-1">
          <Select
            label={t('filters.dsp')}
            placeholder={t('filters.selectDsp')}
            options={dspOptions}
            portalRootId
            menuPlacement="auto"
            value={uploadDspOption}
            onChange={(option) =>
              setUploadDspOption((option as OptionTypeGlobal | null) ?? null)
            }
            parentClassName="w-full z-[1]"
          />
        </div>
      </Modal>

      {uploadDspId ? (
        <UploadShiftFormsModal
          isOpen
          onClose={() => setUploadDspId(null)}
          dspId={uploadDspId}
          canExtract={filesPerm.canView}
          canCreateShift={workPerm.canCreate}
          onUploaded={() => {
            void invalidateShiftQueries();
          }}
        />
      ) : null}

      <Modal
        id="bulk-approve-shifts-modal"
        isOpen={isBulkApproveOpen}
        onClose={() => {
          setIsBulkApproveOpen(false);
          setBulkClassification(null);
        }}
        title={t('bulk.approveTitle')}
        width="sm"
        contentClassName="overflow-visible"
        footer={
          <div className="flex w-full justify-end gap-3">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setIsBulkApproveOpen(false);
                setBulkClassification(null);
              }}
            />
            <Button
              variant="filled"
              title={t('bulk.approve')}
              onClick={handleBulkApprove}
              isDisabled={isBulkWorking}
              isLoading={isBulkWorking}
            />
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          {selectedApprovable.length === 1
            ? t('bulk.approveDescriptionSingle')
            : t('bulk.approveDescription', {
                eligible: selectedApprovable.length,
                selected: selectedShiftList.length
              })}
        </p>
        <div className="pt-4 pb-1">
          <Select
            label={t('bulk.classificationLabel')}
            placeholder={t('bulk.classificationPlaceholder')}
            options={APPROVAL_SERVICE_CLASSIFICATION_OPTIONS}
            portalRootId
            menuPlacement="auto"
            value={
              APPROVAL_SERVICE_CLASSIFICATION_OPTIONS.find(
                (option) => option.value === bulkClassification
              ) ?? null
            }
            onChange={(option) =>
              setBulkClassification(
                ((option as OptionTypeGlobal | null)?.value ??
                  null) as eXPRESServiceClassification | null
              )
            }
            parentClassName="w-full z-[1]"
          />
        </div>
      </Modal>

      <Modal
        isOpen={isBulkRejectOpen}
        onClose={() => {
          setIsBulkRejectOpen(false);
          setBulkRejectReason('');
        }}
        title={t('bulk.kickBackTitle')}
        width="sm"
        footer={
          <div className="flex w-full justify-end gap-3">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setIsBulkRejectOpen(false);
                setBulkRejectReason('');
              }}
            />
            <Button
              variant="filled"
              title={t('bulk.kickBack')}
              onClick={handleBulkReject}
              isDisabled={!bulkRejectReason.trim() || isBulkWorking}
              isLoading={isBulkWorking}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {selectedRejectable.length === 1
              ? t('bulk.kickBackDescriptionSingle')
              : t('bulk.kickBackDescription', {
                  eligible: selectedRejectable.length,
                  selected: selectedShiftList.length
                })}
          </p>
          <InputField
            type="text"
            label={t('bulk.rejectReasonLabel')}
            value={bulkRejectReason}
            onChange={(event) => setBulkRejectReason(event.target.value)}
            placeholder={t('bulk.rejectReasonPlaceholder')}
            parentClassName="w-full"
          />
        </div>
      </Modal>
    </div>
  );
};

export default ShiftsManagement;
