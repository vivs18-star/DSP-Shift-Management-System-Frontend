import { useMemo, useState } from 'react';

import { useAiAssistActivity } from '@api/aiAssist';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { Icon } from '@lib/Common/Icon';
import { Table } from '@lib/Common/Table';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { getActivityStatusLabel } from '../utils/aiAssistDisplay';

import type { ActivityItemData } from '../types';

const statusStyles: Record<string, string> = {
  pending: 'bg-orange-100 text-orange-800',
  accepted: 'bg-green-100 text-green-800',
  edited: 'bg-blue-100 text-blue-800',
  rejected: 'bg-red-100 text-red-800',
  escalated: 'bg-amber-100 text-amber-800',
  assigned: 'bg-purple-100 text-purple-800'
};

export const AIAssistActivity = () => {
  const { t } = useTranslation('aiAssist');
  const navigate = useNavigate();
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);

  const activityColumns = useMemo<ColumnDef<ActivityItemData>[]>(
    () => [
      {
        accessorKey: 'timestamp',
        header: t('activity.columns.dateTime'),
        cell: ({ getValue }) => {
          const ts = getValue() as string;
          return ts ? formatDateTime12Hour(ts) : '—';
        }
      },
      {
        accessorKey: 'shiftId',
        header: t('activity.columns.shiftId'),
        cell: ({ getValue }) => (
          <span className="font-medium font-mono text-xs">
            {(getValue() as string | null) ?? '—'}
          </span>
        )
      },
      {
        accessorKey: 'itemType',
        header: t('activity.columns.itemType'),
        cell: ({ getValue }) => (getValue() as string | null) ?? '—'
      },
      {
        accessorKey: 'message',
        header: t('activity.columns.event')
      },
      {
        accessorKey: 'outcome',
        header: t('activity.columns.outcome'),
        cell: ({ getValue }) => {
          const outcome = (getValue() as string | undefined) ?? '';
          return outcome || '—';
        }
      },
      {
        accessorKey: 'status',
        header: t('activity.columns.status'),
        cell: ({ getValue }) => {
          const status = getValue() as string;
          return (
            <span
              className={clsx(
                'px-2 py-1 rounded-full text-xs capitalize',
                statusStyles[status]
              )}
            >
              {getActivityStatusLabel(status)}
            </span>
          );
        }
      },
      {
        accessorKey: 'actorName',
        header: t('activity.columns.user'),
        cell: ({ getValue }) => (getValue() as string | null) ?? '—'
      }
    ],
    [t]
  );

  const { data, isLoading } = useAiAssistActivity(pageIndex, pageSize);

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const totalCount = data?.total ?? 0;

  return (
    <div className="mx-auto flex w-full flex-col gap-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <div
            onClick={() => navigate(ROUTES.ADMIN_AI_ASSIST.path)}
            className="cursor-pointer"
          >
            <Icon name="backarrow" />
          </div>
          <Icon name="timer" className="w-6 h-6 text-blue-600" />
          <h2 className="text-2xl text-foreground">{t('activity.title')}</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('activity.subtitle')}
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Icon
            name="shield"
            className="w-5 h-5 text-blue-600 shrink-0 mt-0.5"
          />
          <p className="text-xs text-blue-800">{t('activity.auditNotice')}</p>
        </div>
      </div>

      <Table
        data={items}
        columns={activityColumns}
        totalCount={totalCount}
        pageIndex={pageIndex}
        pageSize={pageSize}
        sorting={sorting}
        setSorting={setSorting}
        onPageChange={setPageIndex}
        onPageSizeChange={setPageSize}
        isLoading={isLoading}
        pagination
        theadClassName="sticky top-0 z-10 bg-muted"
      />
    </div>
  );
};
