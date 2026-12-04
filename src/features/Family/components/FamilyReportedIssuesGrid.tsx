import { SupportTicketStatusBadge } from '@features/admin/SupportTickets/components/SupportTicketBadge';
import { formatDate, formatTime12Hour } from '@helper/dateUtils';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Skeleton from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import type { FamilyReportedIssue } from '@api/repositories/familyPortal';
import type { SupportTicketStatus } from '@api/types/supportTickets.dto';

type FamilyReportedIssuesGridProps = {
  issues: FamilyReportedIssue[];
  isLoading?: boolean;
  totalCount: number;
};

export default function FamilyReportedIssuesGrid({
  issues,
  isLoading,
  totalCount
}: FamilyReportedIssuesGridProps) {
  const { t } = useTranslation(['layout', 'supportTickets']);

  if (isLoading) {
    return (
      <div className="w-full bg-card border border-border rounded-10px p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`reported-issue-skel-${i}`}
              className="border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-4"
            >
              <Skeleton count={1} className="h-5 w-2/3" />
              <Skeleton count={1} className="h-4 w-24" />
              <Skeleton count={1} className="h-16 w-full" />
              <Skeleton count={1} className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (totalCount === 0) {
    return (
      <div className="flex min-h-[min(50vh,420px)] w-full flex-col items-center justify-center rounded-10px border border-border bg-card px-6">
        <DataNotFound parentClassName="!py-0 text-center gap-6 max-w-md" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {issues.map((issue) => (
        <div
          key={issue.id}
          className="border rounded-10px p-4 sm:p-5 flex flex-col justify-between h-full gap-4 bg-card border-border"
        >
          <div className="flex flex-col gap-2.5 items-start">
            <h6 className="text-base font-semibold leading-5 text-foreground">
              {issue.dspName || '—'}
            </h6>
            <SupportTicketStatusBadge
              status={issue.status as SupportTicketStatus}
            />
          </div>

          <div className="rounded-lg px-3 py-2.5 text-sm border bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800">
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 dark:text-green-400">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                {t('layout:family.client')}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700 w-fit">
                {issue.clientName || '—'}
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                <span>
                  {t('layout:family.reportedIssues.date')}:{' '}
                  {formatDate(issue.createdAt)}
                </span>
                <span>
                  {t('layout:family.reportedIssues.time')}:{' '}
                  {formatTime12Hour(issue.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {issue.message ? (
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {t('layout:family.reportedIssues.note')}
              </span>
              <p className="text-sm text-foreground whitespace-pre-wrap break-words line-clamp-6">
                {issue.message}
              </p>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
