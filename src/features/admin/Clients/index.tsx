import { useEffect, useMemo, useState } from 'react';

import { CARE_COORDINATOR_KEYS } from '@api/common/careCoordinator.queryKey';
import { patientQueryKeyMap } from '@api/common/patient.queryKey';
import { useDeleteClient } from '@api/patient';
import { PaginatedData } from '@api/types';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import BulkImportButton from '@components/BulkImport/BulkImportButton';
import { ROUTES } from '@constant/routesPath';
import { combineName, handleAxiosError, showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { useRouteHeaderTitle } from '@hooks/useRouteHeaderTitle';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  matchPath,
  useLocation,
  useNavigate,
  useParams
} from 'react-router-dom';

import BulkClientAuditExportModal from './BulkClientAuditExportModal';
import ClientContactNotesHistoryModal from './ClientContactNotesHistoryModal';
import ClientForm from './ClientForm';
import ClientGridView from './ClientGridView';
import ClientVisitLogsModal from './ClientVisitLogsModal';
import CreateClientFromDocumentModal from './components/CreateClientFromDocumentModal';
import useClientManagement from './hooks/useGetClientsColumns';
import RecordClientRelationsCallModal from './RecordClientRelationsCallModal';
import SendShiftFormModal from './SendShiftFormModal';
import {
  clearPendingClientDocumentPrefill,
  setPendingClientDocumentPrefill
} from './utils/clientDocumentPrefill';

import type { CaregiverPatientRow } from './mapCaregiverPatientsToChipItems';

const ClientManagement = ({
  isDashboard = false
}: {
  isDashboard?: boolean;
}) => {
  const { t } = useTranslation('clients');
  const pageTitle = useRouteHeaderTitle();
  const allDspsOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('allDsps'), value: '' }),
    [t]
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<string | null>(null);
  const [dspFilter, setDspFilter] = useState<OptionTypeGlobal>(allDspsOption);
  const [contactNotesClient, setContactNotesClient] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [recordCallClient, setRecordCallClient] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [sendShiftFormClient, setSendShiftFormClient] = useState<{
    id: string;
    name: string;
    caregiverPatients?: CaregiverPatientRow[];
  } | null>(null);
  const [visitLogsClient, setVisitLogsClient] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [isBulkAuditOpen, setIsBulkAuditOpen] = useState(false);
  const [isFromDocumentOpen, setIsFromDocumentOpen] = useState(false);
  const { mutateAsync: deleteClient, isPending: isDeletePending } =
    useDeleteClient();
  const queryClient = useQueryClient();
  const perm = usePermission('CLIENTS');
  const shiftPerm = usePermission('SHIFT_SCHEDULING');
  const workPerm = usePermission('WORK');
  const authUser = useAppSelector(currentUser);
  const roleSlug = authUser?.role?.slug as string | undefined;
  const canAuditExport =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;
  // API restricts POST /patient/extract-from-document to admin/superadmin with CLIENTS canCreate.
  const canCreateFromDocument =
    perm.canCreate && canAuditExport && !isDashboard;

  const handleDeleteClick = (id: string) => {
    setClientToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (clientToDelete) {
      try {
        await deleteClient(clientToDelete);
        setIsDeleteModalOpen(false);
        setClientToDelete(null);
        showToast(t('deletedSuccess'), 'SUCCESS');

        queryClient.invalidateQueries({
          queryKey: patientQueryKeyMap.patientList({})
        });
        queryClient.invalidateQueries({
          queryKey: [CARE_COORDINATOR_KEYS.LIST]
        });
      } catch (error) {
        handleAxiosError(error);
        console.error('Failed to delete client', error);
      }
    }
  };

  const navigate = useNavigate();
  const location = useLocation();
  const { clientId: routeClientId } = useParams<{ clientId?: string }>();

  const toggleFormModal = (id?: string) => {
    if (id) {
      navigate(
        ROUTES.ADMIN_EDIT_CLIENT.navigatePath?.(id) ??
          ROUTES.ADMIN_CLIENT_MANAGEMENT.path
      );
      return;
    }
    navigate(ROUTES.ADMIN_CREATE_CLIENT.path);
  };

  const openViewClient = (id: string) => {
    navigate(
      ROUTES.ADMIN_VIEW_CLIENT.navigatePath?.(id) ??
        ROUTES.ADMIN_CLIENT_MANAGEMENT.path
    );
  };

  const dspFilterId = dspFilter.value || undefined;

  const {
    columns,
    data,
    handleSearchChange,
    isLoading,
    onSortingChange,
    pageIndex,
    pageSize,
    searchQuery,
    setPageSize,
    setSorting,
    sorting,
    total,
    setPageIndex
  } = useClientManagement({
    isDashboard,
    dspFilterId: isDashboard ? undefined : dspFilterId,
    onDeleteClick: perm.canDelete ? handleDeleteClick : undefined,
    onScheduleClick: shiftPerm.canCreate
      ? (id) =>
          navigate(
            ROUTES.ADMIN_SCHEDULE_SHIFTS.navigatePath?.(id) ??
              ROUTES.ADMIN_CLIENT_MANAGEMENT.path
          )
      : undefined,
    onContactNotesClick: perm.canView
      ? (id, name) => setContactNotesClient({ id, name })
      : undefined,
    onRecordCallClick: perm.canCreate
      ? (id, name) => setRecordCallClient({ id, name })
      : undefined,
    onSendShiftFormClick: shiftPerm.canCreate
      ? (id, name, caregiverPatients) =>
          setSendShiftFormClient({
            id,
            name,
            caregiverPatients: caregiverPatients as
              | CaregiverPatientRow[]
              | undefined
          })
      : undefined,
    onViewClick: perm.canView ? openViewClient : undefined,
    onVisitLogsClick: workPerm.canView
      ? (id, name) => setVisitLogsClient({ id, name })
      : undefined,
    toggleFormModal: perm.canEdit ? toggleFormModal : undefined
  });

  const { data: dspData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 500,
    page: 1
  });

  const dspOptions = useMemo(() => {
    const rows = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return [
      allDspsOption,
      ...rows
        .filter((u) => u.id)
        .map((u) => ({
          label: combineName({ names: [u.firstName, u.lastName] }),
          value: u.id as string
        }))
    ];
  }, [dspData, allDspsOption]);

  useEffect(() => {
    setDspFilter((prev) => (prev.value === '' ? allDspsOption : prev));
  }, [allDspsOption]);

  const [isListView, setIsListView] = useState(false);
  const isCreateClientRoute = Boolean(
    matchPath(ROUTES.ADMIN_CREATE_CLIENT.path, location.pathname)
  );
  const isEditClientRoute = Boolean(
    matchPath(ROUTES.ADMIN_EDIT_CLIENT.path, location.pathname)
  );
  const isViewClientRoute = Boolean(
    matchPath(ROUTES.ADMIN_VIEW_CLIENT.path, location.pathname)
  );
  const isClientFormRoute = isCreateClientRoute || isEditClientRoute;
  const formClientId = isEditClientRoute ? (routeClientId ?? null) : null;
  const viewClientId = isViewClientRoute ? (routeClientId ?? null) : null;

  const { isMobileLayout } = useResponsiveLayout();

  const closeFormModal = () => {
    navigate(ROUTES.ADMIN_CLIENT_MANAGEMENT.path, { replace: true });
  };

  const showDesktopFilters = !isDashboard && !isMobileLayout;
  const showViewModeToggle = !isDashboard;

  const resetPage = () => setPageIndex(1);

  const toolbar = (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      <InputField
        type="Search"
        placeholder={t('searchByName')}
        icon="search"
        iconFirst
        iconClassName="text-muted-foreground"
        onChange={handleSearchChange}
        value={searchQuery}
        parentClassName="w-full sm:flex-1 min-w-0 sm:min-w-[200px]"
      />
      {showDesktopFilters && (
        <div className="w-full sm:w-52 min-w-[180px] shrink-0">
          <Select
            options={dspOptions}
            value={dspFilter}
            onChange={(val) => {
              setDspFilter((val as OptionTypeGlobal) ?? allDspsOption);
              resetPage();
            }}
            placeholder={t('allDsps')}
            parentClassName="!gap-0"
          />
        </div>
      )}
      {showViewModeToggle && (
        <ViewModeToggle
          isListView={isListView}
          onSelectGrid={() => setIsListView(false)}
          onSelectList={() => setIsListView(true)}
        />
      )}
      <div className="flex w-full shrink-0 flex-col gap-3 sm:ml-auto sm:w-auto sm:flex-row sm:items-center">
        {canAuditExport && !isDashboard && (
          <Button
            title={t('audit.button')}
            variant="danger"
            onClick={() => setIsBulkAuditOpen(true)}
            className="rounded-xl"
            parentClassName="shrink-0"
          />
        )}
        {canCreateFromDocument && (
          <Button
            title={t('fromDocument.button')}
            variant="outline"
            onClick={() => setIsFromDocumentOpen(true)}
            icon={<Icon name="upload" />}
            isIconFirst
            className="rounded-xl"
            parentClassName="shrink-0"
          />
        )}
        {!isDashboard && (
          <BulkImportButton entity="client" canCreate={perm.canCreate} />
        )}
        {perm.canCreate && (
          <Button
            title={t('addClient')}
            variant="filled"
            onClick={() => toggleFormModal()}
            icon={<Icon name="plus" />}
            isIconFirst
            className="rounded-xl"
            parentClassName="shrink-0"
          />
        )}
      </div>
    </div>
  );

  const mainContent = (
    <>
      {toolbar}
      {isListView ? (
        <Table
          data={data}
          columns={columns}
          className="w-full"
          theadClassName="bg-muted border-b border-border"
          tbodyRowClassName="bg-card hover:bg-muted border-b border-border last:border-b-0 transition-colors"
          onPageChange={setPageIndex}
          onPageSizeChange={setPageSize}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalCount={total}
          onSortingChange={onSortingChange}
          sorting={sorting}
          setSorting={setSorting}
          isLoading={isLoading}
          pagination={!isDashboard}
        />
      ) : (
        <>
          <ClientGridView
            data={data}
            isLoading={isLoading}
            onViewClick={perm.canView ? openViewClient : undefined}
            onVisitLogsClick={
              workPerm.canView
                ? (id, name) => setVisitLogsClient({ id, name })
                : undefined
            }
            onEditClick={perm.canEdit ? toggleFormModal : undefined}
            onScheduleClick={
              shiftPerm.canCreate
                ? (id) =>
                    navigate(
                      ROUTES.ADMIN_SCHEDULE_SHIFTS.navigatePath?.(id) ??
                        ROUTES.ADMIN_CLIENT_MANAGEMENT.path
                    )
                : undefined
            }
            onContactNotesClick={
              perm.canView
                ? (id, name) => setContactNotesClient({ id, name })
                : undefined
            }
            onRecordCallClick={
              perm.canCreate
                ? (id, name) => setRecordCallClient({ id, name })
                : undefined
            }
            onSendShiftFormClick={
              shiftPerm.canCreate
                ? (id, name, caregiverPatients) =>
                    setSendShiftFormClient({
                      id,
                      name,
                      caregiverPatients: caregiverPatients as
                        | CaregiverPatientRow[]
                        | undefined
                    })
                : undefined
            }
            onDeleteClick={perm.canDelete ? handleDeleteClick : undefined}
          />
          <ServerListPagination
            enabled={!isDashboard}
            isLoading={isLoading}
            totalCount={total}
            pageIndex={pageIndex}
            pageSize={pageSize}
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
    </>
  );

  if (isViewClientRoute && !isDashboard && viewClientId && perm.canView) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <ClientForm
          clientId={viewClientId}
          onClose={closeFormModal}
          isOpen
          readOnly
        />
        {contactNotesClient && (
          <ClientContactNotesHistoryModal
            isOpen={Boolean(contactNotesClient)}
            onClose={() => setContactNotesClient(null)}
            clientId={contactNotesClient.id}
            clientName={contactNotesClient.name}
          />
        )}
        {recordCallClient && (
          <RecordClientRelationsCallModal
            isOpen={Boolean(recordCallClient)}
            onClose={() => setRecordCallClient(null)}
            clientId={recordCallClient.id}
            clientName={recordCallClient.name}
          />
        )}
        {sendShiftFormClient && (
          <SendShiftFormModal
            isOpen={Boolean(sendShiftFormClient)}
            onClose={() => setSendShiftFormClient(null)}
            clientId={sendShiftFormClient.id}
            clientName={sendShiftFormClient.name}
            caregiverPatients={sendShiftFormClient.caregiverPatients}
          />
        )}
      </div>
    );
  }

  if (
    isClientFormRoute &&
    !isDashboard &&
    ((isCreateClientRoute && perm.canCreate) ||
      (isEditClientRoute && perm.canEdit))
  ) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <ClientForm clientId={formClientId} onClose={closeFormModal} isOpen />
        {contactNotesClient && (
          <ClientContactNotesHistoryModal
            isOpen={Boolean(contactNotesClient)}
            onClose={() => setContactNotesClient(null)}
            clientId={contactNotesClient.id}
            clientName={contactNotesClient.name}
          />
        )}
        {recordCallClient && (
          <RecordClientRelationsCallModal
            isOpen={Boolean(recordCallClient)}
            onClose={() => setRecordCallClient(null)}
            clientId={recordCallClient.id}
            clientName={recordCallClient.name}
          />
        )}
        {sendShiftFormClient && (
          <SendShiftFormModal
            isOpen={Boolean(sendShiftFormClient)}
            onClose={() => setSendShiftFormClient(null)}
            clientId={sendShiftFormClient.id}
            clientName={sendShiftFormClient.name}
            caregiverPatients={sendShiftFormClient.caregiverPatients}
          />
        )}
      </div>
    );
  }

  return (
    <div className="page-stack">
      {isMobileLayout && !isDashboard && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icon
              name="backarrow"
              onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
              className="icon-wrapper w-4 h-4"
            />
            <h1 className="text-base sm:text-lg font-semibold leading-7 text-foreground">
              {pageTitle}
            </h1>
          </div>
        </div>
      )}
      {!isDashboard ? (
        <div className="rounded-lg  p-4 sm:p-5 flex flex-col gap-4">
          {mainContent}
        </div>
      ) : (
        mainContent
      )}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeletePending}
      />
      {contactNotesClient && (
        <ClientContactNotesHistoryModal
          isOpen={Boolean(contactNotesClient)}
          onClose={() => setContactNotesClient(null)}
          clientId={contactNotesClient.id}
          clientName={contactNotesClient.name}
        />
      )}
      {recordCallClient && (
        <RecordClientRelationsCallModal
          isOpen={Boolean(recordCallClient)}
          onClose={() => setRecordCallClient(null)}
          clientId={recordCallClient.id}
          clientName={recordCallClient.name}
          onSaved={() => {
            setContactNotesClient(recordCallClient);
          }}
        />
      )}
      {sendShiftFormClient && (
        <SendShiftFormModal
          isOpen={Boolean(sendShiftFormClient)}
          onClose={() => setSendShiftFormClient(null)}
          clientId={sendShiftFormClient.id}
          clientName={sendShiftFormClient.name}
          caregiverPatients={sendShiftFormClient.caregiverPatients}
        />
      )}
      {visitLogsClient && (
        <ClientVisitLogsModal
          isOpen={Boolean(visitLogsClient)}
          onClose={() => setVisitLogsClient(null)}
          clientId={visitLogsClient.id}
          clientName={visitLogsClient.name}
        />
      )}
      {canAuditExport && (
        <BulkClientAuditExportModal
          isOpen={isBulkAuditOpen}
          onClose={() => setIsBulkAuditOpen(false)}
        />
      )}
      {canCreateFromDocument && (
        <CreateClientFromDocumentModal
          isOpen={isFromDocumentOpen}
          onClose={() => setIsFromDocumentOpen(false)}
          onContinueBlank={() => {
            clearPendingClientDocumentPrefill();
            setIsFromDocumentOpen(false);
            toggleFormModal();
          }}
          onExtracted={(result, fileName) => {
            setPendingClientDocumentPrefill({ result, fileName });
            setIsFromDocumentOpen(false);
            toggleFormModal();
          }}
        />
      )}
    </div>
  );
};

export default ClientManagement;
