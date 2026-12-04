import { useMemo, useState } from 'react';

import { useGetCareCoordinatorList } from '@api/careCoordinator';
import { useGetPatientList } from '@api/patient';
import { PaginatedData } from '@api/types';
import { CareCoordinatorDTO } from '@api/types/careCoordinator.dto';
import { ClientDTO } from '@api/types/client.dto';
import { GRID_VIEW_PAGE_SIZE } from '@constant/index';
import { isUnityAdminClientName } from '@features/Caregiver/shared/unityAdminClient';
import { combineName, formatPhoneNumber } from '@helper/index';
import { tableActionDeleteButtonClass } from '@lib/Common/actionIconButtonClasses';
import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import { mapCaregiverPatientsToChipItems } from '../mapCaregiverPatientsToChipItems';

/** Query key for GET /patient when filtering by assigned DSP; confirm in Network if list is wrong. */
const PATIENT_LIST_DSP_FILTER_PARAM = 'caregiverId' as const;

/** Scalar patient fields only; DSP rows come from joined caregiverPatients (not a DB column). */
const CLIENT_LIST_COLUMNS = [
  'id',
  'firstName',
  'lastName',
  'address',
  'phone',
  'availableHours',
  'createdAt'
];

type ClientsTableData = {
  data?: Partial<ClientDTO>[];
  total?: number;
  currentPage?: number | string;
  rows?: Partial<ClientDTO>[];
};

function readClientRows(payload: unknown): Partial<ClientDTO>[] {
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as ClientsTableData;
  if (Array.isArray(p.rows)) return p.rows;
  if (Array.isArray(p.data)) return p.data;
  return [];
}

function readClientTotal(payload: unknown, rows: Partial<ClientDTO>[]): number {
  if (!payload || typeof payload !== 'object') return rows.length;
  const total = (payload as ClientsTableData).total;
  return typeof total === 'number' ? total : rows.length;
}

const useClientManagement = ({
  isDashboard = false,
  dspFilterId,
  onDeleteClick,
  onScheduleClick,
  onContactNotesClick,
  onRecordCallClick,
  onSendShiftFormClick,
  onViewClick,
  onVisitLogsClick,
  toggleFormModal
}: {
  isDashboard?: boolean;
  /** Selected DSP user id; omit or empty for all clients */
  dspFilterId?: string;
  onDeleteClick?: (id: string) => void;
  onScheduleClick?: (id: string) => void;
  onContactNotesClick?: (id: string, name: string) => void;
  onRecordCallClick?: (id: string, name: string) => void;
  onSendShiftFormClick?: (
    id: string,
    name: string,
    caregiverPatients?: ClientDTO['caregiverPatients']
  ) => void;
  onViewClick?: (id: string) => void;
  onVisitLogsClick?: (id: string, name: string) => void;
  toggleFormModal?: (id?: string) => void;
}) => {
  const { t } = useTranslation('clients');

  const initialQueryParams = useMemo(
    () => ({
      page: 1,
      limit: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE,
      columns: CLIENT_LIST_COLUMNS,
      ...(dspFilterId ? { [PATIENT_LIST_DSP_FILTER_PARAM]: dspFilterId } : {})
    }),
    [isDashboard, dspFilterId]
  );

  const {
    apiData,
    currentPage: pageIndex,
    pageSize,
    setCurrentPage: setPageIndex,
    setPageSize,
    setSearchQuery,
    onSortingChange,
    sorting,
    setSorting,
    searchQuery
  } = useTableManagement<
    Partial<ClientDTO>[],
    object,
    ReturnType<typeof useGetPatientList>
  >({
    apiCall: (params: object) =>
      // Invoked during useTableManagement render, so this stays a hook call.
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useGetPatientList({ ...params }),
    initialQueryParams,
    defaultPageSize: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE
  });

  // When the DSP filter changes, reset to page 1 during render so the list
  // query never briefly runs with a stale page (empty → “No Data Found”).
  const dspFilterKey = dspFilterId ?? '';
  const [pageResetFilterKey, setPageResetFilterKey] = useState(dspFilterKey);
  if (pageResetFilterKey !== dspFilterKey) {
    setPageResetFilterKey(dspFilterKey);
    setPageIndex(1);
  }

  const { data: ccApi } = useGetCareCoordinatorList<CareCoordinatorDTO>({
    page: 1,
    limit: 500
  });

  const clientIdToCoordinatorName = useMemo(() => {
    const map = new Map<string, string>();
    const rows =
      (ccApi as PaginatedData<CareCoordinatorDTO> | undefined)?.rows ?? [];
    for (const cc of rows) {
      const name = combineName({
        names: [cc.firstName, cc.lastName]
      }).trim();
      if (!name) continue;
      for (const cid of cc.clientIds ?? []) {
        if (!cid) continue;
        const prev = map.get(cid);
        map.set(cid, prev ? `${prev}, ${name}` : name);
      }
    }
    return map;
  }, [ccApi]);

  const {
    data: tablePayload,
    isLoading,
    isFetching,
    dataUpdatedAt
  } = apiData ?? {};
  const clientRows = readClientRows(tablePayload);
  const totalCount = readClientTotal(tablePayload, clientRows);
  const isListLoading = Boolean(
    isLoading || (isFetching && clientRows.length === 0)
  );

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const query = event.target.value;
    setSearchQuery(query);
    setPageIndex(1);
  };

  const hasActions =
    !!onViewClick ||
    !!onVisitLogsClick ||
    !!toggleFormModal ||
    !!onDeleteClick ||
    !!onScheduleClick ||
    !!onContactNotesClick ||
    !!onRecordCallClick ||
    !!onSendShiftFormClick;

  const columns: ColumnDef<ClientDTO>[] = [
    {
      accessorKey: 'firstName',
      id: 'firstName',
      header: t('columns.name'),
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2 font-medium text-foreground">
          <span>
            {row?.original?.firstName || row?.original?.lastName ? (
              <>
                {`${row?.original?.firstName || ''} ${row?.original?.lastName || ''}`}
              </>
            ) : (
              '-'
            )}
          </span>
          {row?.original?.carePlanNeedsResubmission && (
            <Tooltip
              content={<>{t('tooltips.carePlanResubmit')}</>}
              placement="top"
            >
              <span className="inline-flex text-orange-500">
                <Icon name="alerttriangle" className="icon-wrapper w-4 h-4" />
              </span>
            </Tooltip>
          )}
        </span>
      ),
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'availableHours',
      header: t('columns.availableHours'),
      cell: ({ row }) => {
        const v = row?.original?.availableHours;
        if (v === null || v === undefined || Number.isNaN(Number(v)))
          return '-';
        return <span className="text-foreground">{Number(v).toFixed(2)}</span>;
      },
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'phone',
      header: t('columns.phone'),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatPhoneNumber(row.original.phone) || '-'}
        </span>
      ),
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'dsp',
      header: t('columns.dsp'),
      cell: ({ row }) => {
        const dspItems = mapCaregiverPatientsToChipItems(
          row?.original?.caregiverPatients
        );

        if (!dspItems.length) return '-';

        return <Chip items={dspItems} />;
      },
      enableSorting: false
    },
    {
      accessorKey: 'careCoordinator',
      header: t('columns.careCoordinator'),
      cell: ({ row }) => {
        const id = row?.original?.id;
        if (!id) return '-';
        return clientIdToCoordinatorName.get(id) ?? '-';
      },
      enableSorting: false
    },
    ...(hasActions
      ? [
          {
            accessorKey: 'actions',
            header: t('columns.actions'),
            meta: {
              headerClassName: 'text-center!',
              cellClassName: 'text-center'
            },
            cell: ({ row }: { row: { original: ClientDTO } }) => {
              const clientId = row?.original?.id;
              const clientName =
                `${row?.original?.firstName ?? ''} ${row?.original?.lastName ?? ''}`.trim();
              const isSystemUnityAdmin = isUnityAdminClientName(
                row?.original?.firstName,
                row?.original?.lastName
              );
              const canMutateClient = !isSystemUnityAdmin;
              return (
                <div className="flex items-center justify-center gap-2.5">
                  {onViewClick && (
                    <Tooltip
                      content={<>{t('tooltips.viewClient')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() => clientId && onViewClick(clientId)}
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="eye"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {isSystemUnityAdmin && onVisitLogsClick ? (
                    <Tooltip
                      content={<>{t('tooltips.viewVisitLogs')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            clientId && onVisitLogsClick(clientId, clientName)
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="clock"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onSendShiftFormClick ? (
                    <Tooltip
                      content={<>{t('shiftForm.sendTooltip')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            clientId &&
                            onSendShiftFormClick(
                              clientId,
                              clientName,
                              row.original.caregiverPatients
                            )
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="bookmark"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onContactNotesClick ? (
                    <Tooltip
                      content={<>{t('contactNotes.previousContactNotes')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            clientId &&
                            onContactNotesClick(clientId, clientName)
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="filetext"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onRecordCallClick ? (
                    <Tooltip
                      content={<>{t('contactNotes.recordNewCall')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            clientId && onRecordCallClick(clientId, clientName)
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="phone"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onScheduleClick ? (
                    <Tooltip
                      content={<>{t('tooltips.scheduleShifts')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() => clientId && onScheduleClick(clientId)}
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="calendar"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && toggleFormModal ? (
                    <Tooltip
                      content={<>{t('tooltips.editUser')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() => clientId && toggleFormModal(clientId)}
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="edit"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onDeleteClick ? (
                    <Tooltip
                      content={<>{t('tooltips.deleteUser')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() => {
                            onDeleteClick(row?.original?.id);
                          }}
                          className={tableActionDeleteButtonClass}
                          icon={
                            <Icon
                              name="delete"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                </div>
              );
            },
            enableSorting: false
          } as ColumnDef<ClientDTO>
        ]
      : [])
  ];
  return {
    columns,
    data: clientRows as ClientDTO[],
    total: totalCount,
    pageIndex,
    pageSize,
    setPageSize,
    handleSearchChange,
    sorting,
    setSorting,
    onSortingChange,
    isLoading: isListLoading,
    dataUpdatedAt,
    searchQuery,
    setPageIndex
  };
};

export default useClientManagement;
