import { useState } from 'react';

import { groupQueryKeyMap } from '@api/common/group.queryKey';
import { useDeleteGroup } from '@api/group';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import { OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import GroupModal from './components/GroupModal';
import GroupsFilters from './components/GroupsFilters';
import GroupsGridView from './components/GroupsGridView';
import useGroupsManagement from './hooks/useGroupsManagement';

const Groups = () => {
  const { t } = useTranslation('groups');
  const [statusFilter, setStatusFilter] = useState('');
  const [isListView, setIsListView] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editGroupId, setEditGroupId] = useState<string | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { mutateAsync: deleteGroup, isPending: isDeletePending } =
    useDeleteGroup();
  const perm = usePermission('GROUPS');

  const {
    columns,
    data,
    total,
    isLoading,
    handleSearchChange,
    searchQuery,
    pageIndex,
    pageSize,
    setPageIndex,
    setPageSize,
    onSortingChange,
    sorting,
    setSorting
  } = useGroupsManagement({
    status: statusFilter || undefined,
    onEditClick: perm.canEdit
      ? (id: string) => {
          setEditGroupId(id);
          setIsModalOpen(true);
        }
      : undefined,
    onDeleteClick: perm.canDelete
      ? (id: string) => {
          setGroupToDelete(id);
          setIsDeleteModalOpen(true);
        }
      : undefined
  });

  const handleCreateClick = () => {
    setEditGroupId(null);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (groupToDelete) {
      try {
        await deleteGroup(groupToDelete);
        setIsDeleteModalOpen(false);
        setGroupToDelete(null);
        queryClient.invalidateQueries({
          queryKey: groupQueryKeyMap.groupList({})
        });
      } catch (error) {
        handleAxiosError(error);
        console.error('Failed to delete group', error);
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Filters and Search Bar */}
      <div className="flex items-center flex-wrap gap-3 bg-card p-4 rounded-20px shadow-sm">
        <div className="flex-1">
          <GroupsFilters
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            statusFilter={statusFilter}
            onStatusChange={(val: OptionTypeGlobal | null) =>
              setStatusFilter(val?.value?.toString() || '')
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <ViewModeToggle
            appearance="segmented"
            isListView={isListView}
            onSelectGrid={() => setIsListView(false)}
            onSelectList={() => setIsListView(true)}
          />
          {perm.canCreate && (
            <Button
              title={t('createGroup')}
              variant="filled"
              onClick={handleCreateClick}
              icon={<Icon name="plus" className="w-4 h-4" />}
              isIconFirst
              className="rounded-xl h-[48px] px-6!"
            />
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="min-h-[400px]">
        {isListView ? (
          <div className="bg-card p-5 rounded-20px shadow-sm">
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
            />
          </div>
        ) : (
          <>
            <GroupsGridView
              data={data}
              isLoading={isLoading}
              onEditClick={
                perm.canEdit
                  ? (id) => {
                      setEditGroupId(id);
                      setIsModalOpen(true);
                    }
                  : undefined
              }
              onDeleteClick={
                perm.canDelete
                  ? (id) => {
                      setGroupToDelete(id);
                      setIsDeleteModalOpen(true);
                    }
                  : undefined
              }
            />
            <ServerListPagination
              enabled
              isLoading={isLoading}
              totalCount={total}
              pageIndex={pageIndex}
              pageSize={pageSize}
              onPageChange={setPageIndex}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>

      {/* Modals */}
      <GroupModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditGroupId(null);
        }}
        groupId={editGroupId}
      />

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setGroupToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeletePending}
      />
    </div>
  );
};

export default Groups;
