import { formatDate } from '@helper/dateUtils';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import { useTranslation } from 'react-i18next';

import { getFamilyShiftStatusBadge } from './familyShiftStatusBadge';

import type { FamilyShiftNote } from '@api/repositories/familyPortal';

type FamilyShiftListViewProps = {
  shifts: FamilyShiftNote[];
  isLoading?: boolean;
  totalCount: number;
  onShiftClick: (visitId: string) => void;
};

export default function FamilyShiftListView({
  shifts,
  isLoading,
  totalCount,
  onShiftClick
}: FamilyShiftListViewProps) {
  const { t } = useTranslation(['users', 'layout']);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 py-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse bg-muted rounded-xl h-20" />
        ))}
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
    <div className="flex flex-col gap-3">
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
            className="border border-border rounded-xl p-4 cursor-pointer hover:border-primary hover:bg-primary/5 transition-all duration-200"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {shift.clientName || '—'}
                </p>
                <p className="text-xs text-Gray-400">
                  {shift.startedAt ? formatDate(shift.startedAt) : '—'}
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            </div>
            <div className="mt-2 flex flex-col gap-1 min-w-0">
              <p className="text-xs text-muted-foreground">
                {t('layout:family.dsp')}: {shift.dspName || '—'}
              </p>
              {shift.address ? (
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {shift.address}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
