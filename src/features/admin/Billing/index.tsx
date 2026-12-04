import { useMemo, useState } from 'react';

import { useExportBillingReport, useFetchBillingReport } from '@api/newShift';
import { useGetPatientList } from '@api/patient';
import { IPatient } from '@api/types/patient.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import {
  BillingExportResponseDTO,
  BillingNotReadyErrorDTO,
  BillingReportRowDTO
} from '@api/types/visits.dto';
import { useGetUserList } from '@api/user';
import { ROUTES } from '@constant/routesPath';
import {
  getRowBillingFlags,
  parseBillingNotReadyError
} from '@helper/billingReadiness';
import {
  formatDateShort,
  formatDateTime12Hour,
  formatTime12Hour
} from '@helper/dateUtils';
import { downloadTabularData } from '@helper/exportHelper';
import { combineName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import Table, { useTableManagement } from '@lib/Common/Table';
import { toast } from '@lib/Common/Toast/toast';
import TruncatedTextWithTooltip from '@lib/Common/TruncatedTextWithTooltip';
import { ColumnDef } from '@tanstack/react-table';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ActionMeta, MultiValue } from 'react-select';

import {
  useBillingExportTargets,
  useExporteXPRESBillingCsv
} from '../Integrations/api/hooks';

interface SelectOption {
  label: string;
  value: string;
}

interface BillingFilters {
  startDate?: string;
  endDate?: string;
  'dspId[]'?: string[];
  'clientId[]'?: string[];
  [key: string]: unknown;
}

interface BillingTableQueryParams {
  page: number;
  limit: number;
  [key: string]: string | number | string[] | undefined;
}

const Billing = () => {
  const { t } = useTranslation(['billing', 'common']);
  const navigate = useNavigate();
  const perm = usePermission('BILLING');

  const [caregiver, setCaregiver] = useState<SelectOption[]>([]);
  const [client, setClient] = useState<SelectOption[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [startDateError, setStartDateError] = useState<string | null>(null);
  const [endDateError, setEndDateError] = useState<string | null>(null);
  const [isTableVisible, setIsTableVisible] = useState(false);
  const [committedFilters, setCommittedFilters] =
    useState<BillingFilters | null>(null);
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [selectedRows, setSelectedRows] = useState<
    Record<string, BillingReportRowDTO>
  >({});
  const [showReExportModal, setShowReExportModal] = useState(false);
  const [reExportCandidates, setReExportCandidates] = useState<
    BillingReportRowDTO[]
  >([]);
  const [reExportSelection, setReExportSelection] = useState<
    Record<string, boolean>
  >({});
  /** "Export all except flagged": skip timesheets that are not ready to bill. */
  const [excludeFlagged, setExcludeFlagged] = useState(false);
  /** 422 "not ready to bill" result of the last export, with its retry. */
  const [notReadyResult, setNotReadyResult] = useState<{
    payload: BillingNotReadyErrorDTO;
    retryExcludingFlagged: () => Promise<void>;
  } | null>(null);
  /** Inline feedback after an export that skipped flagged timesheets. */
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const { mutateAsync: exportBilling, isPending: isExporting } =
    useExportBillingReport();
  const { data: billingExportTargets = [] } = useBillingExportTargets(
    perm.canView
  );
  const {
    mutateAsync: exporteXPRESBillingCsv,
    isPending: isIntegrationExporting
  } = useExporteXPRESBillingCsv();
  const initialTableParams = useMemo(
    () => ({
      page: 1,
      limit: 10
    }),
    []
  );

  const { data: userData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 1000
  });
  const caregiverOptions =
    userData?.rows
      ?.map((user: Partial<UserDTO>) => ({
        label: combineName({ names: [user.firstName, user.lastName] }),
        value: user.id!
      }))
      .filter(
        (option): option is { label: string; value: string } =>
          option.value !== undefined
      ) || [];

  const { data: clientsData } = useGetPatientList({
    limit: 1000,
    optionsOnly: true
  });
  const clientOptions =
    ((clientsData as unknown as IPatient[]) || [])?.map((item) => ({
      label: combineName({ names: [item.firstName, item.lastName] }),
      value: item.id!
    })) || [];

  const {
    apiData,
    currentPage: pageIndex,
    pageSize,
    setCurrentPage: setPageIndex,
    setPageSize,
    onSortingChange,
    sorting,
    setSorting
  } = useTableManagement<
    BillingReportRowDTO[],
    BillingTableQueryParams,
    ReturnType<typeof useFetchBillingReport>
  >({
    apiCall: function useBillingReportApiCall(params) {
      return useFetchBillingReport(isTableVisible, {
        ...params,
        ...committedFilters,
        refreshSeed
      });
    },
    initialQueryParams: initialTableParams
  });

  const rows = useMemo(
    () => (apiData?.data?.rows as BillingReportRowDTO[]) || [],
    [apiData?.data?.rows]
  );

  const allSelected =
    rows.length > 0 && rows.every((row) => Boolean(selectedRows[row.visitId]));

  const columns = useMemo<ColumnDef<BillingReportRowDTO>[]>(
    () => [
      {
        id: 'select',
        header: () => (
          <CheckboxField
            id="billing-select-all"
            isChecked={allSelected}
            onChange={(event) => {
              const checked = event.target.checked;
              setSelectedRows((prev) => {
                const updated = { ...prev };
                rows.forEach((row) => {
                  if (checked) {
                    updated[row.visitId] = row;
                  } else {
                    delete updated[row.visitId];
                  }
                });
                return updated;
              });
            }}
          />
        ),
        cell: ({ row }) => (
          <CheckboxField
            id={`billing-row-${row.original.visitId}`}
            isChecked={Boolean(selectedRows[row.original.visitId])}
            onChange={(event) =>
              setSelectedRows((prev) => {
                const updated = { ...prev };
                if (event.target.checked) {
                  updated[row.original.visitId] = row.original;
                } else {
                  delete updated[row.original.visitId];
                }
                return updated;
              })
            }
          />
        ),
        enableSorting: false
      },
      {
        accessorKey: 'dspName',
        header: t('columns.dspName'),
        enableSorting: true
      },
      {
        accessorKey: 'clientName',
        header: t('columns.clientName'),
        enableSorting: true
      },
      {
        accessorKey: 'shiftStartDate',
        header: t('columns.shiftStartDate'),
        cell: ({ row }) =>
          row.original.shiftStartDate
            ? formatDateShort(row.original.shiftStartDate)
            : t('notAvailable'),
        enableSorting: true
      },
      {
        accessorKey: 'geoIn',
        header: t('columns.geoIn'),
        enableSorting: false
      },
      {
        accessorKey: 'geoOut',
        header: t('columns.geoOut'),
        enableSorting: false
      },
      {
        accessorKey: 'clockInTime',
        header: t('columns.clockInTime'),
        cell: ({ row }) =>
          row.original.clockInTime
            ? formatTime12Hour(row.original.clockInTime)
            : t('notAvailable'),
        enableSorting: true
      },
      {
        accessorKey: 'clockOutTime',
        header: t('columns.clockOutTime'),
        cell: ({ row }) =>
          row.original.clockOutTime
            ? formatTime12Hour(row.original.clockOutTime)
            : t('notAvailable'),
        enableSorting: true
      },
      {
        accessorKey: 'totalTime',
        header: t('columns.totalTime'),
        enableSorting: false
      },
      {
        accessorKey: 'notes',
        header: t('columns.notes'),
        cell: ({ row }) => (
          <TruncatedTextWithTooltip text={row.original.notes} />
        ),
        enableSorting: false
      },
      {
        id: 'billingStatus',
        header: t('columns.billingStatus'),
        cell: ({ row }) => {
          const previouslyExported = row.original.previouslyExported;
          const lastExportedAt = row.original.lastExportedAt;
          const flags = getRowBillingFlags(row.original);
          const isReady =
            flags.length === 0 && row.original.readyToBill !== false;
          const exportedBadge = previouslyExported ? (
            <div className="flex flex-col gap-0.5">
              <span className="inline-flex items-center w-fit px-2 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs font-semibold">
                {t('status.exported')}{' '}
                {row.original.exportCount > 1
                  ? t('status.exportedCount', {
                      count: row.original.exportCount
                    })
                  : ''}
              </span>
              {lastExportedAt && (
                <span className="text-[10px] text-muted-foreground">
                  {formatDateTime12Hour(lastExportedAt)}
                </span>
              )}
            </div>
          ) : null;

          if (isReady) {
            return (
              exportedBadge ?? (
                <span className="inline-flex items-center px-2 py-1 rounded-full bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-xs font-semibold">
                  {t('status.readyToBill')}
                </span>
              )
            );
          }

          return (
            <div className="flex flex-col gap-1">
              {exportedBadge}
              <span
                className="inline-flex items-center w-fit px-2 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-xs font-semibold"
                title={flags.map((flag) => flag.message).join('\n')}
              >
                {t('status.notReady')}
              </span>
              {flags.length > 0 && (
                <ul
                  className="list-disc pl-4 text-[11px] leading-4 text-amber-700 dark:text-amber-400"
                  data-testid={`billing-flags-${row.original.visitId}`}
                >
                  {flags.map((flag) => (
                    <li key={`${flag.code}-${flag.message}`}>
                      {flag.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        },
        enableSorting: false
      }
    ],
    [allSelected, rows, selectedRows, t]
  );

  const handleApplyCaregiver = (
    newValue: MultiValue<SelectOption>,
    actionMeta: ActionMeta<SelectOption>
  ) => {
    if (
      actionMeta.action === 'select-option' &&
      actionMeta.option?.value === 'all'
    ) {
      setCaregiver([{ label: t('filters.allDsp'), value: 'all' }]);
      return;
    }
    if (
      actionMeta.action === 'select-option' &&
      actionMeta.option?.value !== 'all'
    ) {
      const filtered = (newValue as SelectOption[]).filter(
        (option) => option.value !== 'all'
      );
      setCaregiver(filtered);
      return;
    }
    setCaregiver(newValue as SelectOption[]);
  };

  const handleApplyClient = (
    newValue: MultiValue<SelectOption>,
    actionMeta: ActionMeta<SelectOption>
  ) => {
    if (
      actionMeta.action === 'select-option' &&
      actionMeta.option?.value === 'all'
    ) {
      setClient([{ label: t('filters.allClients'), value: 'all' }]);
      return;
    }
    if (
      actionMeta.action === 'select-option' &&
      actionMeta.option?.value !== 'all'
    ) {
      const filtered = (newValue as SelectOption[]).filter(
        (option) => option.value !== 'all'
      );
      setClient(filtered);
      return;
    }
    setClient(newValue as SelectOption[]);
  };

  const handleRunReport = () => {
    if (!perm.canView) {
      toast.error(t('errors.noViewPermission'));
      return;
    }

    let hasError = false;
    if (!startDate) {
      setStartDateError(t('errors.startDateRequired'));
      hasError = true;
    } else {
      setStartDateError(null);
    }
    if (!endDate) {
      setEndDateError(t('errors.endDateRequired'));
      hasError = true;
    } else {
      setEndDateError(null);
    }
    if (hasError) return;

    setCommittedFilters({
      'dspId[]':
        caregiver.length > 0 && caregiver[0].value !== 'all'
          ? caregiver.map((item) => item.value)
          : undefined,
      'clientId[]':
        client.length > 0 && client[0].value !== 'all'
          ? client.map((item) => item.value)
          : undefined,
      startDate: startDate ? moment(startDate).format('YYYY-MM-DD') : undefined,
      endDate: endDate ? moment(endDate).format('YYYY-MM-DD') : undefined
    });
    setSelectedRows({});
    // Force a refetch even when filters are unchanged.
    setRefreshSeed((prev) => prev + 1);
    setPageIndex(1);
    setIsTableVisible(true);
  };

  const handleResetFilters = () => {
    setCaregiver([]);
    setClient([]);
    setStartDate(null);
    setEndDate(null);
    setStartDateError(null);
    setEndDateError(null);
    setCommittedFilters(null);
    setSelectedRows({});
    setShowReExportModal(false);
    setReExportCandidates([]);
    setReExportSelection({});
    setPageIndex(1);
    setSorting([]);
    setIsTableVisible(false);
    setRefreshSeed(0);
  };

  const selectedRowsList = useMemo(
    () => Object.values(selectedRows),
    [selectedRows]
  );
  const selectedCount = selectedRowsList.length;

  const handleIntegrationExport = async (
    displayName: string,
    excludeFlaggedOverride?: boolean
  ) => {
    if (!perm.canCreate) {
      toast.error(t('errors.noExportPermission'));
      return;
    }
    const visitIds = selectedRowsList.map((row) => row.visitId);
    if (visitIds.length === 0) {
      toast.error(t('errors.noTimesheetsSelected'));
      return;
    }

    const skipFlagged = excludeFlaggedOverride ?? excludeFlagged;
    setExportFeedback(null);
    try {
      const response = await exporteXPRESBillingCsv({
        visitIds,
        clientId: committedFilters?.['clientId[]'],
        dspId: committedFilters?.['dspId[]'],
        startDate: committedFilters?.startDate,
        endDate: committedFilters?.endDate,
        ...(skipFlagged ? { excludeFlagged: true } : {})
      });
      const payload = response?.data;
      if (!payload?.csv) {
        toast.error(t('errors.noExportableRows'));
        return;
      }

      const url = URL.createObjectURL(
        new Blob([payload.csv], { type: 'text/csv;charset=utf-8' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download =
        payload.filename ||
        `${displayName}_Export_${moment().format('YYYYMMDD_HHmmss')}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      const excludedCount = payload.excludedCount ?? 0;
      if (excludedCount > 0) {
        setExportFeedback(
          t('feedback.excludedCount', { count: excludedCount })
        );
      }

      if (payload.unclassifiedCount > 0) {
        toast.success(
          t('toast.integrationExportPartial', {
            count: payload.rowCount,
            omitted: payload.unclassifiedCount,
            name: displayName
          })
        );
      } else {
        toast.success(
          t('toast.integrationExportSuccess', {
            count: payload.rowCount,
            name: displayName
          })
        );
      }
    } catch (error) {
      const notReady = parseBillingNotReadyError(error);
      if (notReady) {
        setNotReadyResult({
          payload: notReady,
          retryExcludingFlagged: () => handleIntegrationExport(displayName, true)
        });
        return;
      }
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          t('errors.integrationExportFailed')
      );
    }
  };

  const performExport = async (
    visitIds: string[],
    excludeFlaggedOverride?: boolean
  ) => {
    if (visitIds.length === 0) {
      toast.error(t('errors.noTimesheetsSelected'));
      return;
    }
    const skipFlagged = excludeFlaggedOverride ?? excludeFlagged;
    setExportFeedback(null);
    try {
      const response = await exportBilling({
        visitIds,
        filters: committedFilters || undefined,
        ...(skipFlagged ? { excludeFlagged: true } : {})
      });
      const payload = (response as { data?: BillingExportResponseDTO })?.data;
      const exportRows = payload?.rows ?? [];

      if (exportRows.length === 0) {
        toast.error(t('errors.noExportableRows'));
        return;
      }

      const csvRows = exportRows.map((row) => ({
        [t('exportColumns.dspName')]: row.dspName,
        [t('exportColumns.clientName')]: row.clientName,
        [t('exportColumns.shiftStartDate')]: row.shiftStartDate
          ? formatDateShort(row.shiftStartDate)
          : t('notAvailable'),
        [t('exportColumns.geoIn')]: row.geoIn,
        [t('exportColumns.geoOut')]: row.geoOut,
        [t('exportColumns.clockInTime')]: row.clockInTime
          ? formatTime12Hour(row.clockInTime)
          : t('notAvailable'),
        [t('exportColumns.clockOutTime')]: row.clockOutTime
          ? formatTime12Hour(row.clockOutTime)
          : t('notAvailable'),
        [t('exportColumns.totalTime')]: row.totalTime,
        [t('exportColumns.notes')]: row.notes
      }));

      downloadTabularData(
        csvRows as Record<string, string>[],
        `Billing_Report_${moment().format('YYYYMMDD_HHmmss')}`,
        undefined,
        'csv'
      );

      setSelectedRows({});
      setRefreshSeed((prev) => prev + 1);
      const excludedCount = payload?.excludedCount ?? 0;
      if (excludedCount > 0) {
        setExportFeedback(
          t('feedback.excludedCount', { count: excludedCount })
        );
      }
      toast.success(t('toast.exportSuccess'));
    } catch (error) {
      const notReady = parseBillingNotReadyError(error);
      if (notReady) {
        setNotReadyResult({
          payload: notReady,
          retryExcludingFlagged: () => performExport(visitIds, true)
        });
        return;
      }
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const apiMessage =
        err?.response?.data?.message ||
        err?.message ||
        t('errors.exportFailed');
      toast.error(apiMessage);
    }
  };

  const handleExportClick = async () => {
    if (!perm.canCreate) {
      toast.error(t('errors.noExportPermission'));
      return;
    }

    if (selectedRowsList.length === 0) {
      toast.error(t('errors.noTimesheetsSelected'));
      return;
    }

    const previouslyExported = selectedRowsList.filter(
      (row) => row.previouslyExported
    );
    if (previouslyExported.length > 0) {
      setReExportCandidates(previouslyExported);
      setReExportSelection(
        previouslyExported.reduce(
          (acc, row) => {
            acc[row.visitId] = true;
            return acc;
          },
          {} as Record<string, boolean>
        )
      );
      setShowReExportModal(true);
      return;
    }

    await performExport(selectedRowsList.map((row) => row.visitId));
  };

  return (
    <div className="page-stack">
      <div className="flex items-center gap-2.5">
        <Icon
          name="backarrow"
          onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
          className="icon-wrapper w-4 h-4 cursor-pointer"
        />
        <h1 className="text-base sm:text-lg font-semibold leading-7 text-foreground">
          {t('title')}
        </h1>
      </div>

      <div className="bg-card rounded-14px p-5 border border-border">
        <h2 className="text-base font-semibold leading-5 text-foreground uppercase tracking-0.3px mb-5">
          {t('reportTitle')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
          <Select
            label={t('filters.dspOptional')}
            placeholder={t('filters.select')}
            isMulti
            options={[
              { label: t('filters.allDsp'), value: 'all' },
              ...caregiverOptions
            ]}
            value={caregiver}
            onChange={handleApplyCaregiver}
            isClearable
          />
          <Select
            label={t('filters.clientOptional')}
            placeholder={t('filters.select')}
            isMulti
            options={[
              { label: t('filters.allClients'), value: 'all' },
              ...clientOptions
            ]}
            value={client}
            onChange={handleApplyClient}
            isClearable
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
          <CustomDatePicker
            selected={startDate}
            onChange={(date: Date | string) => {
              setStartDate(date as Date | null);
              setStartDateError(null);
            }}
            placeholderText={t('filters.startDatePlaceholder')}
            maxDate={endDate || undefined}
            isClearable
            error={startDateError || ''}
            portalRootId="body"
          />
          <CustomDatePicker
            selected={endDate}
            onChange={(date: Date | string) => {
              setEndDate(date as Date | null);
              setEndDateError(null);
            }}
            placeholderText={t('filters.endDatePlaceholder')}
            minDate={startDate || undefined}
            isClearable
            error={endDateError || ''}
            portalRootId="body"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button
            icon={
              <Icon name="search" className="icon-wrapper text-white w-4 h-4" />
            }
            isIconFirst
            variant="filled"
            title={
              apiData?.isLoading ? t('buttons.running') : t('buttons.runReport')
            }
            onClick={handleRunReport}
            isDisabled={!perm.canView}
          />
          <Button
            icon={
              <Icon name="csv" className="icon-wrapper text-white w-4 h-4" />
            }
            isIconFirst
            variant="filled"
            title={
              isExporting
                ? t('buttons.exporting')
                : t('buttons.exportReviewCsv')
            }
            onClick={handleExportClick}
            isDisabled={
              !isTableVisible ||
              isExporting ||
              isIntegrationExporting ||
              !perm.canCreate ||
              selectedCount === 0
            }
          />
          {billingExportTargets.map((target) => (
            <Button
              key={`${target.partnerKey}-${target.templateId}`}
              icon={
                <Icon name="csv" className="icon-wrapper text-white w-4 h-4" />
              }
              isIconFirst
              variant="filled"
              title={
                isIntegrationExporting
                  ? t('buttons.exporting')
                  : t('buttons.exportIntegrationCsv', {
                      name: target.displayName
                    })
              }
              onClick={() => handleIntegrationExport(target.displayName)}
              isDisabled={
                !isTableVisible ||
                isExporting ||
                isIntegrationExporting ||
                !perm.canCreate ||
                selectedCount === 0
              }
            />
          ))}
          {selectedCount > 0 && (
            <span className="text-sm font-medium text-muted-foreground animate-fade-in">
              {t('selectedCount', { count: selectedCount })}
            </span>
          )}
          <CheckboxField
            id="billing-exclude-flagged"
            isChecked={excludeFlagged}
            onChange={(event) => setExcludeFlagged(event.target.checked)}
            label={t('excludeFlagged.label')}
          />
          <Button
            icon={<Icon name="reset" className="icon-wrapper w-4 h-4" />}
            variant="outline"
            onClick={handleResetFilters}
            tooltip={t('filters.resetTooltip')}
            className="rounded-lg! px-3! py-2.5! min-w-[44px]"
            parentClassName="ml-auto"
          />
        </div>

        {exportFeedback && (
          <p
            className="mt-3 text-sm font-medium text-amber-700 dark:text-amber-400"
            role="status"
          >
            {exportFeedback}
          </p>
        )}

        {isTableVisible && (
          <div className="mt-6">
            <Table
              data={rows}
              columns={columns}
              className="w-full"
              onPageChange={setPageIndex}
              onPageSizeChange={setPageSize}
              pageIndex={pageIndex}
              pageSize={pageSize}
              totalCount={apiData?.data?.total || 0}
              onSortingChange={onSortingChange}
              sorting={sorting}
              setSorting={setSorting}
              isLoading={apiData?.isLoading}
            />
          </div>
        )}
      </div>

      <Modal
        id="re-export-confirmation-modal"
        isOpen={showReExportModal}
        onClose={() => setShowReExportModal(false)}
        title={t('reExportModal.title')}
        width="md"
      >
        <p className="text-sm text-muted-foreground mb-4">
          {t('reExportModal.description')}
        </p>
        <div className="max-h-64 overflow-y-auto border border-border rounded-lg p-3 space-y-2">
          {reExportCandidates.map((row) => (
            <div
              key={row.visitId}
              className="flex items-center justify-between gap-3 border-b border-border pb-2 last:border-b-0"
            >
              <CheckboxField
                id={`re-export-${row.visitId}`}
                isChecked={reExportSelection[row.visitId] ?? true}
                onChange={(event) =>
                  setReExportSelection((prev) => ({
                    ...prev,
                    [row.visitId]: event.target.checked
                  }))
                }
                label={`${row.dspName} • ${row.clientName}`}
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {row.lastExportedAt
                  ? t('reExportModal.lastExported', {
                      date: formatDateTime12Hour(row.lastExportedAt)
                    })
                  : t('reExportModal.previouslyExported')}
              </span>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 mt-5">
          <Button
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={() => setShowReExportModal(false)}
          />
          <Button
            variant="filled"
            title={t('buttons.confirmExport')}
            onClick={async () => {
              setShowReExportModal(false);
              const blockedIds = new Set(
                Object.entries(reExportSelection)
                  .filter(([, selected]) => !selected)
                  .map(([id]) => id)
              );
              const finalIds = selectedRowsList
                .map((row) => row.visitId)
                .filter((id) => !blockedIds.has(id));
              await performExport(finalIds);
            }}
          />
        </div>
      </Modal>

      <Modal
        id="billing-not-ready-modal"
        isOpen={Boolean(notReadyResult)}
        onClose={() => setNotReadyResult(null)}
        title={t('notReadyModal.title')}
        width="md"
      >
        {notReadyResult && (
          <>
            <p className="text-sm text-muted-foreground mb-4">
              {t('notReadyModal.description', {
                count: notReadyResult.payload.flaggedCount,
                valid: notReadyResult.payload.validCount
              })}
            </p>
            <div className="max-h-64 overflow-y-auto border border-border rounded-lg p-3 space-y-2">
              {notReadyResult.payload.flagged.map((item) => (
                <div
                  key={item.visitId}
                  className="border-b border-border pb-2 last:border-b-0"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      {`${item.dspName} • ${item.clientName}`}
                    </span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {item.date
                        ? formatDateShort(item.date)
                        : t('notAvailable')}
                    </span>
                  </div>
                  <ul className="list-disc pl-4 mt-1 text-xs text-amber-700 dark:text-amber-400">
                    {item.reasons.map((reason) => (
                      <li key={`${reason.code}-${reason.message}`}>
                        {reason.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <Button
                variant="outline"
                title={t('common:buttons.cancel')}
                onClick={() => setNotReadyResult(null)}
              />
              {notReadyResult.payload.validCount > 0 && (
                <Button
                  variant="filled"
                  title={t('notReadyModal.exportValid', {
                    count: notReadyResult.payload.validCount
                  })}
                  isDisabled={isExporting || isIntegrationExporting}
                  onClick={async () => {
                    const retry = notReadyResult.retryExcludingFlagged;
                    setNotReadyResult(null);
                    await retry();
                  }}
                />
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default Billing;
