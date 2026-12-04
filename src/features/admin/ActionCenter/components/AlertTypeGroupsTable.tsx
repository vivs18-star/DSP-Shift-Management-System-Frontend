import Skeleton from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateShort } from '@/helper/dateUtils';

import {
  ALERT_DISPLAY_GROUP_ORDER,
  type AlertDisplayGroup,
  type AlertGroupSummary
} from '../utils/alertDisplayGroups';

interface AlertTypeGroupsTableProps {
  rows: AlertGroupSummary[];
  selectedGroup: AlertDisplayGroup | null;
  onSelectGroup: (group: AlertDisplayGroup) => void;
  isLoading?: boolean;
}

const TH_CLASS =
  'px-3 sm:px-5 py-4 text-sm font-semibold leading-18px text-muted-foreground text-left whitespace-nowrap first:rounded-tl-10px last:rounded-tr-10px';

const TD_CLASS =
  'px-3 sm:px-5 py-3.5 text-sm font-normal leading-18px text-foreground align-middle';

const SKELETON_ROW_COUNT = ALERT_DISPLAY_GROUP_ORDER.length;

function priorityChipClass(level: 'high' | 'medium' | 'low'): string {
  switch (level) {
    case 'high':
      return 'bg-red-100 text-red-700 dark:bg-[#302424] dark:text-red-300';
    case 'medium':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
    default:
      return 'bg-muted text-muted-foreground border border-border';
  }
}

function AlertTypeGroupsTableSkeleton() {
  return (
    <>
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
        <tr
          key={`alert-group-skeleton-${index}`}
          className="border-b border-border last:border-b-0 even:bg-muted/30"
        >
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-32 max-w-full" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-8" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-5 w-20 rounded-[4px]" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-24" />
          </td>
          <td className={TD_CLASS}>
            <Skeleton className="h-4 w-28" />
          </td>
        </tr>
      ))}
    </>
  );
}

const AlertTypeGroupsTable = ({
  rows,
  selectedGroup,
  onSelectGroup,
  isLoading = false
}: AlertTypeGroupsTableProps) => {
  const { t } = useTranslation('actionCenter');
  const showSkeleton = isLoading;

  const handleRowActivate = (groupId: AlertDisplayGroup, total: number) => {
    if (isLoading || total === 0) return;
    onSelectGroup(groupId);
  };

  return (
    <section className="mb-3 min-w-0 max-w-full">
      <h2 className="mb-3 text-sm font-semibold text-grey500">
        {t('alertGroups.title')}
      </h2>

      <div
        className={clsx(
          'w-full max-w-full bg-card border border-border rounded-10px overflow-x-auto overscroll-x-contain',
          'max-md:[scrollbar-width:thin]'
        )}
      >
        <table className="w-full min-w-max table-auto">
          <thead className="rounded-t-10px bg-muted border-b border-solid border-border">
            <tr>
              <th className={TH_CLASS}>{t('alertGroups.columns.type')}</th>
              <th className={TH_CLASS}>{t('alertGroups.columns.count')}</th>
              <th className={TH_CLASS}>{t('alertGroups.columns.priority')}</th>
              <th className={TH_CLASS}>{t('alertGroups.columns.mostRecent')}</th>
              <th className={TH_CLASS}>{t('alertGroups.columns.action')}</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton ? (
              <AlertTypeGroupsTableSkeleton />
            ) : (
              rows.map((row) => {
                const isSelected = selectedGroup === row.id;
                const isInteractive = !isLoading && row.total > 0;
                const priorityEntries = (
                  [
                    ['high', row.priorityCounts.high] as const,
                    ['medium', row.priorityCounts.medium] as const,
                    ['low', row.priorityCounts.low] as const
                  ] as const
                ).filter(([, count]) => count > 0);

                return (
                  <tr
                    key={row.id}
                    role={isInteractive ? 'button' : undefined}
                    tabIndex={isInteractive ? 0 : undefined}
                    aria-pressed={isInteractive ? isSelected : undefined}
                    aria-label={
                      isInteractive
                        ? isSelected
                          ? t('alertGroups.viewingAlerts')
                          : t('alertGroups.viewAlerts')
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
                      {t(`alertGroups.types.${row.id}`)}
                    </td>
                    <td className={clsx(TD_CLASS, 'tabular-nums')}>
                      {row.total}
                    </td>
                    <td className={TD_CLASS}>
                      <div className="flex max-w-[280px] flex-wrap gap-1">
                        {priorityEntries.length ? (
                          priorityEntries.map(([level, count]) => (
                            <span
                              key={level}
                              className={clsx(
                                'inline-flex rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium leading-none',
                                priorityChipClass(level)
                              )}
                            >
                              {t(`alertGroups.priorityChip`, {
                                count,
                                level: t(`priorityOptions.${level}`)
                              })}
                            </span>
                          ))
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>
                    </td>
                    <td className={clsx(TD_CLASS, 'whitespace-nowrap')}>
                      {row.mostRecentAt
                        ? formatDateShort(row.mostRecentAt)
                        : '—'}
                    </td>
                    <td className={TD_CLASS}>
                      <span className="text-sm font-semibold text-error600">
                        {t('alertGroups.viewAlerts')}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default AlertTypeGroupsTable;
