import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import Skeleton from './base';

function useSkeletonAriaLabel(key: string) {
  const { t } = useTranslation('common');
  return t(`accessibility.${key}`);
}

export function AppointmentCardSkeleton() {
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="h-4 w-28 max-w-full" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-4 rounded" />
        </div>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-4">
        <Skeleton className="h-4 w-32 max-w-full" />
        <Skeleton className="h-4 w-32 max-w-full" />
      </div>
      <Skeleton className="h-4 w-full" />
    </div>
  );
}

export function AppointmentListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShifts')}
    >
      {Array.from({ length: count }, (_, index) => (
        <AppointmentCardSkeleton key={`appointment-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DspShiftListRowSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3 shadow-sm dark:rounded-none dark:border-0 dark:bg-transparent dark:px-0 dark:py-4 dark:shadow-none">
      <div className="grid grid-cols-1 items-center gap-4 xl:grid-cols-[minmax(200px,1.2fr)_minmax(168px,0.95fr)_minmax(0,1.45fr)_minmax(148px,0.9fr)_auto] xl:gap-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full bg-peach-50 dark:bg-surface" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-20 rounded-md" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-12" />
        </div>
        <Skeleton className="h-8 w-full" />
        <div className="space-y-1 xl:justify-self-end">
          <Skeleton className="ml-auto h-6 w-20 rounded-full" />
          <Skeleton className="ml-auto h-3 w-24" />
        </div>
        <Skeleton className="ml-auto h-9 w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function DspShiftListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="space-y-3 dark:divide-y dark:divide-border/70 dark:space-y-0"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShifts')}
    >
      {Array.from({ length: count }, (_, index) => (
        <DspShiftListRowSkeleton key={`dsp-shift-row-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function ClientCardSkeleton() {
  return (
    <div className="flex w-full flex-col gap-2 rounded-14px border border-border bg-card p-3 sm:gap-1.5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-2/3 max-w-full" />
        <Skeleton className="h-8 w-24 rounded-md" />
      </div>
      <div className="flex items-start gap-2">
        <Skeleton className="mt-1 h-4 w-4 shrink-0 rounded" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}

export function ClientGridSkeleton({
  count = 6,
  className,
  columnsClassName = 'grid-cols-1 md:grid-cols-2'
}: {
  count?: number;
  className?: string;
  /** Column classes; replaces the default so a list layout stays one column. */
  columnsClassName?: string;
}) {
  return (
    <div
      className={clsx(
        'grid gap-2.5 md:gap-5',
        columnsClassName,
        className
      )}
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingClients')}
    >
      {Array.from({ length: count }, (_, index) => (
        <ClientCardSkeleton key={`client-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function ActiveShiftPanelSkeleton() {
  return (
    <div
      className="flex min-h-[245px] flex-col"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingActiveShift')}
    >
      <div className="mb-6 flex items-center justify-between gap-2">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <Skeleton className="mb-4 h-4 w-40" />
      <div className="mb-6 flex flex-wrap gap-8">
        <Skeleton className="h-12 w-36" />
        <Skeleton className="h-12 w-28" />
        <Skeleton className="h-12 w-28" />
      </div>
      <div className="mt-auto grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function DashboardListRowSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b border-border py-4 last:border-b-0">
      <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-40 max-w-full" />
        <Skeleton className="h-3 w-52 max-w-full" />
        <Skeleton className="h-5 w-28 rounded-full" />
      </div>
    </div>
  );
}

export function DashboardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label={useSkeletonAriaLabel('loadingList')}>
      {Array.from({ length: count }, (_, index) => (
        <DashboardListRowSkeleton key={`dashboard-row-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DashboardTimelineSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="relative min-h-[120px] pl-2"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingTimeline')}
    >
      <span
        className="absolute bottom-3 left-[11px] top-3 w-px bg-border"
        aria-hidden
      />
      <div className="space-y-4">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={`timeline-skeleton-${index}`}
            className="relative flex gap-4"
          >
            <Skeleton className="mt-1 h-3 w-3 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-3 pb-1">
              <Skeleton className="h-3 w-16" />
              <div className="flex items-start gap-3">
                <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-36 max-w-full" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardActionCardSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loading')}
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="flex items-start gap-3">
        <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-32 max-w-full" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-8 w-full rounded" />
        <Skeleton className="h-8 w-full rounded" />
      </div>
      <div className="space-y-3 border-t border-border pt-4">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="mx-auto h-9 w-44 rounded-lg" />
    </div>
  );
}

export function DashboardAlertsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingAlerts')}
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`alert-skeleton-${index}`}
          className="rounded-xl border border-border bg-background p-4"
        >
          <Skeleton className="mb-3 h-4 w-24 rounded-full" />
          <Skeleton className="mb-2 h-4 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="flex min-h-[86px] flex-1 items-center gap-4 rounded-lg border border-border bg-card p-4">
      <Skeleton className="h-[60px] w-[60px] shrink-0 rounded-full bg-peach-50 dark:bg-surface" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-6 w-12" />
        <Skeleton className="h-4 w-20" />
      </div>
    </div>
  );
}

export function MyShiftHubSkeleton() {
  return (
    <div
      className="w-full space-y-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShifts')}
    >
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm md:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-28" />
          </div>
          <Skeleton className="hidden h-8 w-[110px] rounded md:block" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <StatCardSkeleton key={`my-shift-stat-${index}`} />
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end">
          <div className="min-h-[218px] flex-1 space-y-4 rounded-xl border border-dashed border-primary/30 p-4">
            <Skeleton className="h-4 w-28" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-[84px] w-[84px] rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-5 w-32" />
              </div>
            </div>
            <div className="flex flex-col gap-4 md:flex-row">
              <Skeleton className="h-20 flex-1 rounded-xl" />
              <Skeleton className="h-20 flex-1 rounded-xl" />
            </div>
          </div>
          <div className="h-[218px] flex-[1.05] space-y-4 rounded-lg border border-border bg-background p-5">
            <Skeleton className="h-6 w-28" />
            <div className="flex gap-8">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 flex-1" />
            </div>
            <div className="flex gap-4">
              <Skeleton className="h-12 flex-1 rounded-lg" />
              <Skeleton className="h-12 flex-1 rounded-lg" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,626fr)_minmax(340px,484fr)]">
        <div className="min-h-[456px] rounded-xl border border-border bg-card p-5 shadow-sm">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-2 h-4 w-28" />
          <div className="mt-5 space-y-4">
            {Array.from({ length: 2 }, (_, index) => (
              <div key={`timeline-item-${index}`} className="flex gap-3">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-16 flex-1 rounded-xl" />
              </div>
            ))}
          </div>
          <Skeleton className="mx-auto mt-5 h-10 w-[220px] rounded-lg" />
        </div>
        <div className="space-y-5">
          <div className="min-h-[176px] rounded-xl border border-border bg-card p-4">
            <Skeleton className="h-6 w-40" />
            <div className="mt-4 flex items-center gap-2">
              <Skeleton className="h-[50px] w-[50px] rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          </div>
          <div className="min-h-[235px] rounded-xl border border-border bg-card p-4">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="mt-3 h-[118px] w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ShiftCalendarSkeleton() {
  return (
    <div
      className="flex flex-col gap-5 xl:flex-row xl:items-start"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingCalendar')}
    >
      <div className="min-w-0 flex-1 space-y-4">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-16 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </div>
          <div className="grid grid-cols-7 gap-px bg-border p-4">
            {Array.from({ length: 35 }, (_, index) => (
              <Skeleton
                key={`calendar-cell-${index}`}
                className="h-16 w-full"
              />
            ))}
          </div>
        </div>
      </div>
      <div className="w-full shrink-0 space-y-4 xl:w-[340px]">
        <div className="rounded-xl border border-border bg-card p-5">
          <Skeleton className="mb-4 h-6 w-32" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <Skeleton className="mb-4 h-6 w-28" />
          <DspShiftListSkeleton count={2} />
        </div>
      </div>
    </div>
  );
}

export function GridCardSkeleton() {
  return (
    <div className="flex h-full flex-col gap-4 rounded-10px border border-border p-4 sm:p-5">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-full" />
      <div className="mt-auto flex justify-end gap-3">
        <Skeleton className="h-9 w-9 rounded-md" />
        <Skeleton className="h-9 w-9 rounded-md" />
      </div>
    </div>
  );
}

export function GridViewSkeleton({
  count = 4,
  columns = 'grid-cols-1 md:grid-cols-2'
}: {
  count?: number;
  columns?: string;
}) {
  return (
    <div
      className={clsx('grid gap-5', columns)}
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loading')}
    >
      {Array.from({ length: count }, (_, index) => (
        <GridCardSkeleton key={`grid-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DspConversationRowSkeleton() {
  return (
    <div className="flex w-full items-center gap-3 px-3 py-3.5">
      <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-32 max-w-full" />
          <Skeleton className="h-3 w-10 shrink-0" />
        </div>
        <Skeleton className="h-3 w-full max-w-[85%]" />
      </div>
    </div>
  );
}

export function DspConversationListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingConversations')}
    >
      {Array.from({ length: count }, (_, index) => (
        <DspConversationRowSkeleton key={`conversation-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DspFormCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-stretch">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-4">
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-48 max-w-full" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/4 max-w-full" />
              <div className="flex flex-wrap gap-2 pt-1">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          </div>
        </div>
        <Skeleton className="hidden h-9 w-[150px] shrink-0 rounded-lg md:block" />
      </div>
    </div>
  );
}

export function DspFormListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="space-y-2.5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingForms')}
    >
      {Array.from({ length: count }, (_, index) => (
        <DspFormCardSkeleton key={`form-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DspFormFieldSkeleton({
  labelWidth = 'w-28'
}: {
  labelWidth?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Skeleton className={`h-4 ${labelWidth} rounded-md`} />
      <Skeleton className="h-11 w-full rounded-lg" />
    </div>
  );
}

export function DspFormSubmitSkeleton({
  fieldCount = 5
}: {
  fieldCount?: number;
}) {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingForm')}
    >
      {Array.from({ length: fieldCount }, (_, index) => (
        <DspFormFieldSkeleton
          key={`form-field-skeleton-${index}`}
          labelWidth={index % 2 === 0 ? 'w-28' : 'w-36'}
        />
      ))}
      <Skeleton className="h-10 w-32 rounded-lg" />
    </div>
  );
}

export function ClientDetailSkeleton() {
  return (
    <div
      className="flex w-full flex-col gap-5 rounded-2xl border border-border bg-card p-3 sm:p-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingClientDetails')}
    >
      <Skeleton className="h-7 w-2/3 max-w-full" />
      <Skeleton className="h-px w-full" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={`client-info-skeleton-${index}`}
            className="flex items-start gap-2.5"
          >
            <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-full max-w-[240px]" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2.5 rounded-14px border border-border bg-muted p-4">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function DetailSectionSkeleton({
  titleWidth = 'w-40',
  contentHeight = 'h-20'
}: {
  titleWidth?: string;
  contentHeight?: string;
}) {
  return (
    <div
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingSection')}
    >
      <Skeleton className={`h-4 ${titleWidth}`} />
      <Skeleton className={`${contentHeight} w-full rounded-lg`} />
    </div>
  );
}

export function ShiftHandoffModalSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingHandoff')}
    >
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-full max-w-[320px]" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-36" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton
            key={`handoff-item-${index}`}
            className="h-14 w-full rounded-lg"
          />
        ))}
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function DocumentPreviewSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-lg border-2 border-dashed border-border bg-muted py-10 px-6"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingDocument')}
    >
      <Skeleton className="mx-auto h-[min(75vh,820px)] w-full max-w-4xl rounded-md" />
    </div>
  );
}

export function AuditLogListSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div
      className="flex flex-col gap-3"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingLogs')}
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={`audit-log-skeleton-${index}`}
          className="h-24 w-full rounded-xl"
        />
      ))}
    </div>
  );
}

export function SelectFieldSkeleton() {
  return (
    <div
      className="flex flex-col gap-2"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingOptions')}
    >
      <Skeleton className="h-4 w-56 max-w-full" />
      <Skeleton className="h-10 w-full rounded-lg" />
    </div>
  );
}

export function AppPageSkeleton() {
  return (
    <div
      className="flex min-h-screen w-full flex-col gap-4 bg-background p-4 sm:p-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingPage')}
    >
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <div className="mt-2 space-y-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function DspDashboardSkeleton() {
  return (
    <div
      className="dsp-dashboard flex min-h-screen flex-col gap-4 bg-background"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingDashboard')}
    >
      <Skeleton className="aspect-[1024/217] w-full rounded-[15px] max-md:h-[159px] max-md:min-h-[159px] max-md:max-h-[159px] max-md:aspect-auto" />

      <div className="hidden flex-col gap-4 lg:flex">
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-start gap-4">
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full max-w-md" />
            </div>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        </div>
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 lg:gap-4">
          {Array.from({ length: 4 }, (_, index) => (
            <StatCardSkeleton key={`dashboard-stat-${index}`} />
          ))}
        </div>
        <div className="hidden rounded-lg border border-border bg-card p-5 lg:block">
          <DashboardActionCardSkeleton />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <Skeleton className="mb-4 h-6 w-28" />
          <DashboardListSkeleton count={2} />
        </div>
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <Skeleton className="mb-4 h-6 w-32" />
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton
                key={`quick-action-${index}`}
                className="h-[93px] w-full rounded-[11px]"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border p-5">
          <Skeleton className="h-6 w-36" />
        </div>
        <DashboardAlertsSkeleton count={3} />
      </div>
    </div>
  );
}

export function DspActionItemCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full max-w-md" />
          <Skeleton className="h-3 w-2/3 max-w-sm" />
        </div>
      </div>
    </div>
  );
}

export function DspActionItemListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="space-y-2.5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingActions')}
    >
      {Array.from({ length: count }, (_, index) => (
        <DspActionItemCardSkeleton key={`action-item-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function DspActionCenterSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingActionCenter')}
    >
      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="mt-2 h-4 w-64 max-w-full" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={`action-stat-${index}`}
              className="h-16 rounded-lg"
            />
          ))}
        </div>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-10 w-full max-w-md rounded-lg" />
        <div className="flex gap-3">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>
      <DspActionItemListSkeleton count={4} />
    </div>
  );
}

export function DspMessagesPageSkeleton() {
  return (
    <div
      className="flex min-h-[min(70vh,720px)] flex-col gap-0 overflow-hidden rounded-xl border border-border bg-card lg:flex-row"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingMessages')}
    >
      <aside className="flex w-full shrink-0 flex-col border-b border-border lg:w-[340px] lg:border-b-0 lg:border-r">
        <div className="border-b border-border p-4">
          <Skeleton className="h-6 w-28" />
        </div>
        <div className="p-2">
          <DspConversationListSkeleton count={6} />
        </div>
      </aside>
      <div className="hidden min-w-0 flex-1 flex-col lg:flex">
        <div className="border-b border-border p-4">
          <Skeleton className="h-6 w-40" />
        </div>
        <DspMessageThreadSkeleton />
      </div>
    </div>
  );
}

export function DspMessageThreadSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col gap-4 p-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingMessages')}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={`message-bubble-${index}`}
          className={clsx(
            'flex',
            index % 2 === 0 ? 'justify-start' : 'justify-end'
          )}
        >
          <Skeleton
            className={clsx(
              'h-14 rounded-2xl',
              index % 2 === 0
                ? 'w-[min(72%,320px)] rounded-bl-md'
                : 'w-[min(60%,280px)] rounded-br-md'
            )}
          />
        </div>
      ))}
    </div>
  );
}

export function DspRecipientListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="divide-y divide-border"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingRecipients')}
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`recipient-skeleton-${index}`}
          className="flex items-center gap-3 px-4 py-3"
        >
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-48 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DspFormsPageSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingFormsPage')}
    >
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Skeleton className="h-[50px] w-[50px] shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={`forms-stat-${index}`}
              className="h-[50px] rounded-xl"
            />
          ))}
        </div>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-background/35 p-4">
        <Skeleton className="h-10 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <SelectFieldSkeleton />
          <SelectFieldSkeleton />
          <SelectFieldSkeleton />
        </div>
      </div>
      <DspFormListSkeleton count={4} />
    </div>
  );
}

export function DspShiftListPageSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShifts')}
    >
      <div className="space-y-3">
        <Skeleton className="h-4 w-64 max-w-full" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-10 w-32 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <AppointmentListSkeleton count={5} />
    </div>
  );
}

export function DspClientsPageSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingClients')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
      </div>
      <ClientGridSkeleton count={6} />
    </div>
  );
}

export function DspClientDetailPageSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingClient')}
    >
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-4 w-4 rounded" />
        <Skeleton className="h-6 w-32" />
      </div>
      <ClientDetailSkeleton />
      <AppointmentListSkeleton count={4} />
    </div>
  );
}

export function DspShiftFormPageSkeleton() {
  return (
    <div
      className="flex flex-col gap-5 pb-6"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShiftForm')}
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-5 rounded-md" />
        <Skeleton className="h-5 w-40 rounded-md" />
      </div>
      <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-4 w-36 rounded-md" />
        <DspFormFieldSkeleton labelWidth="w-16" />
        <DspFormFieldSkeleton labelWidth="w-36" />
      </div>
      <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-4 w-40 rounded-md" />
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <DspFormFieldSkeleton labelWidth="w-24" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function DspQueuedShiftPageSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-xl rounded-xl border border-border bg-card p-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingQueuedShift')}
    >
      <DashboardActionCardSkeleton />
    </div>
  );
}

export function DspVisitDetailsPageSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label={useSkeletonAriaLabel('loadingShiftDetails')}
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-4 rounded" />
        <Skeleton className="h-6 w-32" />
      </div>
      <DashboardActionCardSkeleton />
      <DetailSectionSkeleton titleWidth="w-40" contentHeight="h-20" />
      <DetailSectionSkeleton titleWidth="w-44" contentHeight="h-32" />
      <DetailSectionSkeleton titleWidth="w-32" contentHeight="h-24" />
    </div>
  );
}
