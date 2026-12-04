import { useMemo, useState } from 'react';

import { useSoftDeleteCareCoordinator } from '@api/careCoordinator';
import { careCoordinatorQueryKeyMap } from '@api/common/careCoordinator.queryKey';
import {
  COORDINATOR_TYPES,
  COORDINATOR_TYPE_LABELS,
  CoordinatorType
} from '@api/types/careCoordinator.dto';
import BulkImportButton from '@components/BulkImport/BulkImportButton';
import { ROUTES } from '@constant/routesPath';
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
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import CareCoordinatorGridView from './components/CareCoordinatorGridView';
import CareCoordinatorModal from './components/CareCoordinatorModal';
import ViewCareCoordinatorModal from './components/ViewCareCoordinatorModal';
import useCareCoordinatorManagement, {
  useTypeFilterState
} from './hooks/useCareCoordinatorColumns';

const CareCoordinators = ({
  isDashboard = false
}: {
  isDashboard?: boolean;
}) => {
  const { t } = useTranslation('careCoordinators');
  const pageTitle = useRouteHeaderTitle();
  const queryClient = useQueryClient();
  const { typeFilter, setTypeFilter } = useTypeFilterState();
  const perm = usePermission('CARE_COORDINATORS');

  const typeFilterOptions = useMemo(
    () => [
      { label: t('allTypes'), value: 'all' as const },
      ...COORDINATOR_TYPES.map((typeKey) => ({
        label: t(`types.${typeKey}`, {
          defaultValue: COORDINATOR_TYPE_LABELS[typeKey]
        }),
        value: typeKey
      }))
    ],
    [t]
  );

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [idToDelete, setIdToDelete] = useState<string | null>(null);
  const { mutateAsync: softDeleteCoordinator, isPending: isDeletePending } =
    useSoftDeleteCareCoordinator();

  const handleDeleteClick = (id: string) => {
    setIdToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!idToDelete) return;
    try {
      await softDeleteCoordinator(idToDelete);
      setIsDeleteModalOpen(false);
      setIdToDelete(null);
      queryClient.invalidateQueries({
        queryKey: [careCoordinatorQueryKeyMap.list()[0]]
      });
    } catch {
      /* toast handled by mutation */
    }
  };

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const openModal = (id?: string) => {
    setEditingId(id ?? null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
  };

  const openViewModal = (id: string) => {
    setViewingId(id);
  };

  const closeViewModal = () => {
    setViewingId(null);
  };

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
  } = useCareCoordinatorManagement({
    isDashboard,
    onViewClick: perm.canView ? openViewModal : undefined,
    onDeleteClick: perm.canDelete ? handleDeleteClick : undefined,
    toggleFormModal: perm.canEdit ? openModal : undefined,
    typeFilter
  });

  const navigate = useNavigate();
  const [isListView, setIsListView] = useState(false);
  const { isMobileLayout } = useResponsiveLayout();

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
        {!isDashboard && (
          <div className="w-full sm:w-52 min-w-[180px] shrink-0">
            <Select
              options={typeFilterOptions}
              value={typeFilterOptions.find((opt) => opt.value === typeFilter)}
              onChange={(val) => {
                const v = (val as OptionTypeGlobal | null)?.value;
                if (v === 'all' || !v) setTypeFilter('all');
                else setTypeFilter(v as CoordinatorType);
                setPageIndex(1);
              }}
              placeholder={t('allTypes')}
              className="rounded-xl!"
              parentClassName="!gap-0"
            />
          </div>
        )}
        {!isDashboard && (
          <ViewModeToggle
            isListView={isListView}
            onSelectGrid={() => setIsListView(false)}
            onSelectList={() => setIsListView(true)}
          />
        )}
        {!isDashboard && (
          <BulkImportButton
            entity="care-coordinator"
            canCreate={perm.canCreate}
            parentClassName="shrink-0 sm:ml-auto"
          />
        )}
        {perm.canCreate && (
          <Button
            title={t('addCoordinator')}
            variant="filled"
            onClick={() => openModal()}
            icon={<Icon name="plus" />}
            isIconFirst
            className="rounded-xl"
            parentClassName={
              isDashboard ? 'shrink-0 sm:ml-auto' : 'shrink-0'
            }
          />
        )}
      </div>
      {isListView ? (
        <Table
          data={data}
          columns={columns}
          className="w-full"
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
          <CareCoordinatorGridView
            data={data}
            isLoading={isLoading}
            totalCount={total}
            onViewClick={perm.canView ? openViewModal : undefined}
            onEditClick={perm.canEdit ? openModal : undefined}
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
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('removeTitle')}
        description={t('removeDescription')}
        isLoading={isDeletePending}
      />
      <CareCoordinatorModal
        isOpen={isFormOpen}
        onClose={closeForm}
        coordinatorId={editingId}
      />
      <ViewCareCoordinatorModal
        isOpen={Boolean(viewingId)}
        onClose={closeViewModal}
        coordinatorId={viewingId}
      />
    </div>
  );
};

export default CareCoordinators;
