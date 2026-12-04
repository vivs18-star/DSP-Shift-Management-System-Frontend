import { useGetAnnouncementsAdmin } from '@api/announcements';
import {
  AnnouncementAdminListItemDTO,
  AnnouncementListResponse
} from '@api/types/announcement.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/helper/dateUtils';

import AnnouncementStatusPill from '../components/AnnouncementStatusPill';
import { ANNOUNCEMENT_PRIORITY_PILL_CLASS } from '../utils/announcementTokens';

interface UseAnnouncementsManagementProps {
  priority?: string;
  onView?: (id: string) => void;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
}

function readAnnouncementList(payload: unknown): {
  rows: AnnouncementAdminListItemDTO[];
  total: number;
} {
  if (!payload || typeof payload !== 'object') {
    return { rows: [], total: 0 };
  }
  const list = payload as Partial<AnnouncementListResponse>;
  return {
    rows: Array.isArray(list.rows) ? list.rows : [],
    total: typeof list.total === 'number' ? list.total : 0
  };
}

const useAnnouncementsManagement = ({
  priority,
  onView,
  onEditClick,
  onDeleteClick
}: UseAnnouncementsManagementProps) => {
  const { t } = useTranslation('announcements');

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
  } = useTableManagement<AnnouncementAdminListItemDTO[], object>({
    apiCall: (params: object) => useGetAnnouncementsAdmin(params),
    initialQueryParams: {
      page: 1,
      limit: 10,
      priority: priority || undefined
    },
    defaultPageSize: 10
  });

  const { rows: data, total } = readAnnouncementList(apiData?.data);
  const isLoading = apiData?.isLoading || false;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setPageIndex(1);
  };

  const columns: ColumnDef<AnnouncementAdminListItemDTO>[] = [
    {
      accessorKey: 'title',
      header: t('columns.title'),
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onView?.(row.original.id)}
          className="text-sm font-medium text-foreground hover:underline text-left cursor-pointer"
        >
          {row.original.title}
        </button>
      )
    },
    {
      accessorKey: 'priority',
      header: t('columns.priority'),
      cell: ({ row }) => (
        <span
          className={clsx(
            'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
            ANNOUNCEMENT_PRIORITY_PILL_CLASS[row.original.priority]
          )}
        >
          {t(`priority.${row.original.priority}`, {
            defaultValue: row.original.priority
          })}
        </span>
      )
    },
    {
      id: 'status',
      accessorFn: (row) => row.expiresAt,
      header: t('columns.status'),
      enableSorting: false,
      cell: ({ row }) => (
        <AnnouncementStatusPill expiresAt={row.original.expiresAt} />
      )
    },
    {
      accessorKey: 'targetAllUsers',
      header: t('columns.audience'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.targetAllUsers
            ? t('columns.audienceAll')
            : t('columns.audienceSpecific')}
        </span>
      )
    },
    {
      accessorKey: 'reactionCount',
      header: t('columns.reactions'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.reactionCount}
        </span>
      )
    },
    {
      accessorKey: 'commentCount',
      header: t('columns.comments'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.commentCount}
        </span>
      )
    },
    {
      accessorKey: 'createdAt',
      header: t('columns.createdAt'),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      )
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => {
        if (!onView && !onEditClick && !onDeleteClick) return null;
        return (
          <div className="flex items-center justify-end gap-2">
            {onView && (
              <Tooltip content={<>{t('tooltips.view')}</>} placement="top">
                <span className="inline-block">
                  <Button
                    variant="none"
                    className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                    onClick={() => onView(row.original.id)}
                    icon={
                      <Icon
                        name="eye"
                        className="w-4 h-4 text-muted-foreground"
                      />
                    }
                  />
                </span>
              </Tooltip>
            )}
            {onEditClick && (
              <Tooltip content={<>{t('tooltips.edit')}</>} placement="top">
                <span className="inline-block">
                  <Button
                    variant="none"
                    className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                    onClick={() => onEditClick(row.original.id)}
                    icon={
                      <Icon
                        name="edit"
                        className="w-4 h-4 text-muted-foreground"
                      />
                    }
                  />
                </span>
              </Tooltip>
            )}
            {onDeleteClick && (
              <Tooltip content={<>{t('tooltips.delete')}</>} placement="top">
                <span className="inline-block">
                  <Button
                    variant="none"
                    className="p-2! rounded-lg border border-red-500/40 text-red-500 dark:text-red-400 bg-transparent hover:bg-red-500/10 transition-all"
                    onClick={() => onDeleteClick(row.original.id)}
                    icon={<Icon name="close" className="w-4 h-4" />}
                  />
                </span>
              </Tooltip>
            )}
          </div>
        );
      }
    }
  ];

  return {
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
  };
};

export default useAnnouncementsManagement;
