import { formatDate, formatTime12Hour } from '@helper/dateUtils';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Skeleton from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getFamilyShiftStatusBadge } from './familyShiftStatusBadge';

import type { FamilyShiftNote } from '@api/repositories/familyPortal';

type FamilyShiftGridViewProps = {
  shifts: FamilyShiftNote[];
  isLoading?: boolean;
  totalCount: number;
  onShiftClick: (visitId: string) => void;
};

export default function FamilyShiftGridView({
  shifts,
  isLoading,
  totalCount,
  onShiftClick
}: FamilyShiftGridViewProps) {
  const { t } = useTranslation(['users', 'layout']);

  if (isLoading) {
    return (
      <div className="w-full bg-card border border-border rounded-10px p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`shift-grid-skel-${i}`}
              className="border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-4"
            >
              <Skeleton count={1} className="h-5 w-2/3" />
              <Skeleton count={1} className="h-4 w-24" />
              <Skeleton count={1} className="h-16 w-full" />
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
      {shifts.map((shift) => {
        const statusBadge = getFamilyShiftStatusBadge(shift.status, t);
        return (
          <div
            key={shift.visitId}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onShiftClick(shift.visitId);
              }
            }}
            onClick={() => onShiftClick(shift.visitId)}
            className="border rounded-10px p-4 sm:p-5 flex flex-col justify-between h-full gap-4 bg-card border-border cursor-pointer hover:border-primary hover:bg-primary/5 transition-all duration-200"
          >
            <div className="flex flex-col gap-2.5 items-start">
              <h6 className="text-base font-semibold leading-5 text-foreground">
                {shift.clientName || '—'}
              </h6>
              <div
                className={clsx(
                  'text-13px font-semibold px-2.5 py-0.5 rounded-full uppercase',
                  statusBadge.className
                )}
              >
                {statusBadge.label}
              </div>
            </div>

            <div className="rounded-lg px-3 py-2.5 text-sm border bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800">
              <div className="flex flex-col gap-1">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 dark:text-green-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  {t('layout:family.dsp')}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700 w-fit">
                  {shift.dspName || '—'}
                </span>
                {shift.startedAt ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span>
                      {t('layout:family.started')}:{' '}
                      {formatDate(shift.startedAt)}
                    </span>
                    <span>{formatTime12Hour(shift.startedAt)}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {shift.address ? (
              <p className="text-xs text-muted-foreground line-clamp-2">
                {shift.address}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
