import { useMemo, useState } from 'react';

import { useDeleteAnnouncement } from '@api/announcements';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';

import AnnouncementDetailModal from './components/AnnouncementDetailModal';
import AnnouncementModal from './components/AnnouncementModal';
import useAnnouncementsManagement from './hooks/useAnnouncementsManagement';

const Announcements = () => {
  const { t } = useTranslation('announcements');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editAnnouncementId, setEditAnnouncementId] = useState<string | null>(
    null
  );
  const [viewAnnouncementId, setViewAnnouncementId] = useState<string | null>(
    null
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [announcementToDelete, setAnnouncementToDelete] = useState<
    string | null
  >(null);

  const { mutateAsync: deleteAnnouncement, isPending: isDeletePending } =
    useDeleteAnnouncement();
  const perm = usePermission('ANNOUNCEMENTS');

  const priorityOptions = useMemo(
    () => [
      { label: t('allPriorities'), value: '' },
      { label: t('priority.NORMAL'), value: 'NORMAL' },
      { label: t('priority.MEDIUM'), value: 'MEDIUM' },
      { label: t('priority.IMPORTANT'), value: 'IMPORTANT' }
    ],
    [t]
  );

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
  } = useAnnouncementsManagement({
    priority: priorityFilter || undefined,
    onView: (id) => setViewAnnouncementId(id),
    onEditClick: perm.canEdit
      ? (id: string) => {
          setEditAnnouncementId(id);
          setIsModalOpen(true);
        }
      : undefined,
    onDeleteClick: perm.canDelete
      ? (id: string) => {
          setAnnouncementToDelete(id);
          setIsDeleteModalOpen(true);
        }
      : undefined
  });

  const handleCreateClick = () => {
    setEditAnnouncementId(null);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!announcementToDelete) return;
    try {
      await deleteAnnouncement(announcementToDelete);
      setIsDeleteModalOpen(false);
      setAnnouncementToDelete(null);
    } catch (error) {
      handleAxiosError(error);
      console.error('Failed to delete announcement', error);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center flex-wrap gap-3 bg-card p-4 rounded-20px shadow-sm">
        <div className="flex-1 min-w-75">
          <InputField
            type="search"
            placeholder={t('searchAnnouncements')}
            icon="search"
            iconFirst
            iconClassName="text-muted-foreground"
            onChange={handleSearchChange}
            value={searchQuery}
            parentClassName="w-full"
            className="rounded-xl!"
          />
        </div>
        <div className="w-48">
          <Select
            options={priorityOptions}
            value={priorityOptions.find((opt) => opt.value === priorityFilter)}
            onChange={(val) =>
              setPriorityFilter(
                (val as OptionTypeGlobal | null)?.value?.toString() || ''
              )
            }
            placeholder={t('allPriorities')}
            className="rounded-xl!"
            parentClassName="!gap-0"
          />
        </div>
        {perm.canCreate && (
          <Button
            title={t('createAnnouncement')}
            variant="filled"
            onClick={handleCreateClick}
            icon={<Icon name="plus" className="w-4 h-4" />}
            isIconFirst
            className="rounded-xl h-[48px] px-6!"
          />
        )}
      </div>

      <div className="bg-card p-5 rounded-20px shadow-sm min-h-[400px]">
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

      <AnnouncementModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditAnnouncementId(null);
        }}
        announcementId={editAnnouncementId}
      />

      <AnnouncementDetailModal
        isOpen={Boolean(viewAnnouncementId)}
        onClose={() => setViewAnnouncementId(null)}
        announcementId={viewAnnouncementId}
      />

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setAnnouncementToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeletePending}
      />
    </div>
  );
};

export default Announcements;
