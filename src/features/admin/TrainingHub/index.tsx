import { useEffect, useMemo, useState } from 'react';

import {
  useArchiveTrainingContent,
  useGetTrainingHubAdminList,
  usePublishTrainingContent
} from '@api/trainingHub';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import { formatDate } from '@/helper/dateUtils';

import TrainingContentModal from './components/TrainingContentModal';
import TrainingStatusPill from './components/TrainingStatusPill';
import {
  TRAINING_CONTENT_CATEGORIES,
  TRAINING_CONTENT_STATUSES,
  TRAINING_CONTENT_TYPES
} from './utils/trainingHubShared';

import type {
  TrainingContentCategory,
  TrainingContentDTO,
  TrainingContentStatus,
  TrainingContentType
} from '@api/types/trainingHub.dto';

const AdminTrainingHub = () => {
  const { t } = useTranslation('trainingHub');
  const perm = usePermission('TRAINING_HUB');
  const [search, setSearch] = useState('');
  const [contentType, setContentType] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [confirmPublishId, setConfirmPublishId] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);

  const params = useMemo(
    () => ({
      page,
      limit: pageSize,
      q: search || undefined,
      contentType: (contentType || undefined) as
        | TrainingContentType
        | undefined,
      status: (status || undefined) as TrainingContentStatus | undefined,
      category: (category || undefined) as TrainingContentCategory | undefined
    }),
    [page, pageSize, search, contentType, status, category]
  );

  const { data, isLoading, refetch } = useGetTrainingHubAdminList(params);
  const { mutateAsync: publishContent, isPending: isPublishing } =
    usePublishTrainingContent();
  const { mutateAsync: archiveContent, isPending: isArchiving } =
    useArchiveTrainingContent();

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;

  // Recover if page is past the last page (e.g. after the old 0-based pageIndex bug).
  useEffect(() => {
    if (isLoading) return;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [isLoading, page, pageSize, total]);

  const columns = useMemo<ColumnDef<TrainingContentDTO>[]>(
    () => [
      {
        accessorKey: 'title',
        header: t('columns.title'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-semibold text-foreground">
              {row.original.title}
            </p>
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {row.original.shortDescription}
            </p>
          </div>
        )
      },
      {
        accessorKey: 'contentType',
        header: t('columns.type'),
        cell: ({ row }) => t(`types.${row.original.contentType}`)
      },
      {
        accessorKey: 'category',
        header: t('columns.category'),
        cell: ({ row }) => t(`categories.${row.original.category}`)
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        cell: ({ row }) => <TrainingStatusPill status={row.original.status} />
      },
      {
        accessorKey: 'ownerName',
        header: t('columns.owner')
      },
      {
        accessorKey: 'contentUpdatedAt',
        header: t('columns.updated'),
        cell: ({ row }) =>
          formatDate(row.original.contentUpdatedAt?.slice(0, 10) ?? '')
      },
      {
        id: 'actions',
        header: t('columns.actions'),
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {perm.canEdit ? (
              <Button
                type="button"
                variant="outline"
                title={t('actions.edit')}
                className="h-8 cursor-pointer px-2 text-xs"
                onClick={() => {
                  setEditId(row.original.id);
                  setIsModalOpen(true);
                }}
              />
            ) : null}
            {perm.canEdit && row.original.status !== 'PUBLISHED' ? (
              <Button
                type="button"
                variant="outline"
                title={t('actions.publish')}
                className="h-8 cursor-pointer px-2 text-xs"
                onClick={() => setConfirmPublishId(row.original.id)}
              />
            ) : null}
            {perm.canEdit && row.original.status !== 'ARCHIVED' ? (
              <Button
                type="button"
                variant="outline"
                title={t('actions.archive')}
                className="h-8 cursor-pointer px-2 text-xs"
                onClick={() => setConfirmArchiveId(row.original.id)}
              />
            ) : null}
          </div>
        )
      }
    ],
    [perm.canEdit, t]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 rounded-20px bg-card p-4 shadow-sm">
        <div className="min-w-75 flex-1">
          <InputField
            type="search"
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          options={[
            { label: t('allTypes'), value: '' },
            ...TRAINING_CONTENT_TYPES.map((value) => ({
              label: t(`types.${value}`),
              value
            }))
          ]}
          value={
            [
              { label: t('allTypes'), value: '' },
              ...TRAINING_CONTENT_TYPES.map((value) => ({
                label: t(`types.${value}`),
                value
              }))
            ].find((opt) => opt.value === contentType) ?? null
          }
          onChange={(option) => {
            setContentType(
              String((option as { value?: string } | null)?.value ?? '')
            );
            setPage(1);
          }}
          parentClassName="min-w-40"
        />
        <Select
          options={[
            { label: t('allStatuses'), value: '' },
            ...TRAINING_CONTENT_STATUSES.map((value) => ({
              label: t(`status.${value}`),
              value
            }))
          ]}
          value={
            [
              { label: t('allStatuses'), value: '' },
              ...TRAINING_CONTENT_STATUSES.map((value) => ({
                label: t(`status.${value}`),
                value
              }))
            ].find((opt) => opt.value === status) ?? null
          }
          onChange={(option) => {
            setStatus(
              String((option as { value?: string } | null)?.value ?? '')
            );
            setPage(1);
          }}
          parentClassName="min-w-36"
        />
        <Select
          options={[
            { label: t('allCategories'), value: '' },
            ...TRAINING_CONTENT_CATEGORIES.map((value) => ({
              label: t(`categories.${value}`),
              value
            }))
          ]}
          value={
            [
              { label: t('allCategories'), value: '' },
              ...TRAINING_CONTENT_CATEGORIES.map((value) => ({
                label: t(`categories.${value}`),
                value
              }))
            ].find((opt) => opt.value === category) ?? null
          }
          onChange={(option) => {
            setCategory(
              String((option as { value?: string } | null)?.value ?? '')
            );
            setPage(1);
          }}
          parentClassName="min-w-44"
        />
        {perm.canCreate ? (
          <Button
            type="button"
            variant="filled"
            title={t('addContent')}
            icon={<Icon name="plus" className="icon-wrapper h-4 w-4" />}
            className="cursor-pointer"
            onClick={() => {
              setEditId(null);
              setIsModalOpen(true);
            }}
          />
        ) : null}
      </div>

      <div className="rounded-20px bg-card p-4 shadow-sm">
        <div className="mb-4">
          <h1 className="text-xl font-semibold text-foreground">
            {t('title')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Table
          columns={columns}
          data={rows}
          isLoading={isLoading}
          pageIndex={page}
          pageSize={pageSize}
          totalCount={total}
          sorting={sorting}
          setSorting={setSorting}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      <TrainingContentModal
        isOpen={isModalOpen}
        contentId={editId}
        onClose={() => {
          setIsModalOpen(false);
          setEditId(null);
          void refetch();
        }}
      />

      <DeleteModal
        isOpen={Boolean(confirmPublishId)}
        onClose={() => setConfirmPublishId(null)}
        onConfirm={async () => {
          if (!confirmPublishId) return;
          try {
            await publishContent(confirmPublishId);
            showToast(t('actions.publish'), 'SUCCESS');
            setConfirmPublishId(null);
          } catch (error) {
            handleAxiosError(error);
          }
        }}
        title={t('actions.publish')}
        description={t('confirmPublish')}
        confirmButtonText={t('actions.publish')}
        isLoading={isPublishing}
      />

      <DeleteModal
        isOpen={Boolean(confirmArchiveId)}
        onClose={() => setConfirmArchiveId(null)}
        onConfirm={async () => {
          if (!confirmArchiveId) return;
          try {
            await archiveContent(confirmArchiveId);
            showToast(t('actions.archive'), 'SUCCESS');
            setConfirmArchiveId(null);
          } catch (error) {
            handleAxiosError(error);
          }
        }}
        title={t('actions.archive')}
        description={t('confirmArchive')}
        confirmButtonText={t('actions.archive')}
        isLoading={isArchiving}
      />
    </div>
  );
};

export default AdminTrainingHub;
