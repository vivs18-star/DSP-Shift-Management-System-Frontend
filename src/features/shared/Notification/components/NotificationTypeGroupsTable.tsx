import Skeleton from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDateShort } from '@/helper/dateUtils';

import type {
  NotificationEventGroupId,
  NotificationEventGroupSummary
} from '../utils/notificationDisplayGroups';

interface NotificationTypeGroupsTableProps {
  rows: NotificationEventGroupSummary[];
  selectedGroup: NotificationEventGroupId | null;
  onSelectGroup: (group: NotificationEventGroupId) => void;
  isLoading?: boolean;
}

const TH_CLASS =
  'px-3 sm:px-5 py-4 text-sm font-semibold leading-18px text-muted-foreground text-left whitespace-nowrap first:rounded-tl-10px last:rounded-tr-10px';

const TD_CLASS =
  'px-3 sm:px-5 py-3.5 text-sm font-normal leading-18px text-foreground align-middle';

export const NOTIFICATION_BUCKET_PAGE_SIZE = 5;

/** Viewport when scrolling: sticky header + five data rows visible. */
const BUCKET_TABLE_SCROLL_VIEWPORT_PX = 336;

const SKELETON_ROW_COUNT = NOTIFICATION_BUCKET_PAGE_SIZE;

function NotificationTypeGroupsTableSkeleton() {
  return (
    <>
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
        <tr
          key={`notification-group-skeleton-${index}`}
          className="border-b border-border last:border-b-0 even:bg-muted/30"
        >
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-40 max-w-full" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-8" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-5 w-16 rounded-[4px]" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-24" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-32" />
          </td>
        </tr>
      ))}
    </>
  );
}

const NotificationTypeGroupsTable = ({
  rows,
  selectedGroup,
  onSelectGroup,
  isLoading = false
}: NotificationTypeGroupsTableProps) => {
  const { t } = useTranslation('notifications');
  const showSkeleton = isLoading;
  const [visibleBucketCount, setVisibleBucketCount] = useState(
    NOTIFICATION_BUCKET_PAGE_SIZE
  );

  const bucketsWithData = useMemo(
    () => rows.filter((row) => Number(row.total) > 0),
    [rows]
  );

  const bucketSignature = useMemo(
    () => bucketsWithData.map((row) => `${row.id}:${row.total}`).join('|'),
    [bucketsWithData]
  );

  useEffect(() => {
    setVisibleBucketCount(NOTIFICATION_BUCKET_PAGE_SIZE);
  }, [bucketSignature]);

  const visibleRows = showSkeleton
    ? []
    : bucketsWithData.slice(0, visibleBucketCount);

  const hasMoreBuckets =
    !showSkeleton && bucketsWithData.length > visibleBucketCount;

  /** Inner scroll only after expanding past the first page of buckets. */
  const needsVerticalScroll =
    !showSkeleton && visibleRows.length > NOTIFICATION_BUCKET_PAGE_SIZE;

  const handleRowActivate = (
    groupId: NotificationEventGroupId,
    total: number
  ) => {
    if (isLoading || total === 0) return;
    onSelectGroup(groupId);
  };

  const groupLabel = (id: NotificationEventGroupId) =>
    t(`eventGroups.types.${id}`, {
      defaultValue: id
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
    });

  return (
    <section className="mb-5 min-w-0 max-w-full">
      <h2 className="mb-3 text-sm font-semibold text-grey500">
        {t('eventGroups.title')}
      </h2>

      <div
        className={clsx(
          'w-full max-w-full bg-card border border-border rounded-10px overscroll-x-contain',
          'max-md:[scrollbar-width:thin]'
        )}
      >
        <div
          className={clsx(
            'overflow-x-auto',
            needsVerticalScroll
              ? 'overflow-y-auto max-h-[var(--bucket-table-scroll-viewport)]'
              : 'overflow-y-hidden'
          )}
          style={
            {
              '--bucket-table-scroll-viewport': `${BUCKET_TABLE_SCROLL_VIEWPORT_PX}px`
            } as CSSProperties
          }
        >
          <table className="w-full min-w-max table-auto">
            <thead className="sticky top-0 z-10 rounded-t-10px bg-muted border-b border-solid border-border">
              <tr>
                <th className={TH_CLASS}>{t('eventGroups.columns.type')}</th>
                <th className={TH_CLASS}>{t('eventGroups.columns.count')}</th>
                <th className={TH_CLASS}>{t('eventGroups.columns.unread')}</th>
                <th className={TH_CLASS}>
                  {t('eventGroups.columns.mostRecent')}
                </th>
                <th className={TH_CLASS}>{t('eventGroups.columns.action')}</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton ? (
                <NotificationTypeGroupsTableSkeleton />
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className={clsx(
                      TD_CLASS,
                      'text-center text-muted-foreground'
                    )}
                  >
                    {t('eventGroups.empty')}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
                const isSelected = selectedGroup === row.id;
                const isInteractive = !isLoading && row.total > 0;

                return (
                  <tr
                    key={row.id}
                    role={isInteractive ? 'button' : undefined}
                    tabIndex={isInteractive ? 0 : undefined}
                    aria-pressed={isInteractive ? isSelected : undefined}
                    aria-label={
                      isInteractive
                        ? isSelected
                          ? t('eventGroups.viewingNotifications')
                          : t('eventGroups.viewNotifications')
                        : undefined
                    }
                    onClick={() => handleRowActivate(row.id, row.total)}
                    onKeyDown={(event) => {
                      if (!isInteractive) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleRowActivate(row.id, row.total);
                      }
                    }}
                    className={clsx(
                      'border-b border-border last:border-b-0 transition-colors',
                      isInteractive && 'cursor-pointer',
                      !isInteractive && 'opacity-70',
                      isSelected
                        ? 'bg-peach-50 hover:bg-peach-50 dark:bg-peach-900/30 dark:hover:bg-peach-900/30'
                        : 'even:bg-muted/30 hover:bg-muted'
                    )}
                  >
                    <td className={clsx(TD_CLASS, 'font-medium')}>
                      {groupLabel(row.id)}
                    </td>
                    <td className={clsx(TD_CLASS, 'tabular-nums')}>
                      {row.total}
                    </td>
                    <td className={TD_CLASS}>
                      {row.unread > 0 ? (
                        <span className="inline-flex rounded-[4px] bg-red-100 px-1.5 py-0.5 text-[10px] font-medium leading-none text-red-700 dark:bg-[#302424] dark:text-red-300">
                          {t('eventGroups.unreadChip', { count: row.unread })}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className={clsx(TD_CLASS, 'whitespace-nowrap')}>
                      {row.mostRecentAt
                        ? formatDateShort(row.mostRecentAt)
                        : '—'}
                    </td>
                    <td className={TD_CLASS}>
                      <span className="text-sm font-semibold text-error600">
                        {t('eventGroups.viewNotifications')}
                      </span>
                    </td>
                  </tr>
                );
                })
              )}
            </tbody>
          </table>
        </div>
        {hasMoreBuckets ? (
          <div className="border-t border-border px-3 py-2.5 sm:px-5">
            <button
              type="button"
              onClick={() =>
                setVisibleBucketCount((count) =>
                  Math.min(
                    count + NOTIFICATION_BUCKET_PAGE_SIZE,
                    bucketsWithData.length
                  )
                )
              }
              className="w-full text-center text-sm font-medium text-primary cursor-pointer hover:underline"
            >
              {t('eventGroups.loadMoreTypes', {
                remaining: bucketsWithData.length - visibleBucketCount
              })}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default NotificationTypeGroupsTable;
