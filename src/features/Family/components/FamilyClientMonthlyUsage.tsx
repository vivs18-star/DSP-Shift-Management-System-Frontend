import { useFamilyClientMonthlyUsage } from '@api/familyPortal';
import { formatHours } from '@features/admin/Clients/clientHoursHistory.constants';
import { useTranslation } from 'react-i18next';

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

const currentMonthKey = (): string => {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
};

export default function FamilyClientMonthlyUsage() {
  const { t } = useTranslation('layout');
  const { data, isLoading, isError } = useFamilyClientMonthlyUsage();

  const monthKey = data?.month ?? currentMonthKey();
  const monthLabel = formatMonthLabel(monthKey);
  const remainingHours = data?.availableHours ?? 0;
  const allocatedHours = data?.clientTotalAllocatedHours ?? 0;
  const usedHours = data?.hoursUsed ?? 0;
  const availableMiles = data?.availableMiles ?? 0;
  const usedMileage = data?.totalMileage ?? 0;
  const showMileage = Boolean(data?.mileageAllowed);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: showMileage ? 5 : 3 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-xl border border-border bg-muted/40 h-[72px]"
          />
        ))}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t('family.monthlyUsage.title')}
        {!isError && data?.clientName ? (
          <span className="normal-case tracking-normal font-normal text-muted-foreground">
            {' '}
            · {monthLabel}
            {data.clientName ? ` · ${data.clientName}` : ''}
          </span>
        ) : (
          <span className="normal-case tracking-normal font-normal text-muted-foreground">
            {' '}
            · {monthLabel}
          </span>
        )}
      </p>

      <dl
        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${showMileage ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}
      >
        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
          <dt className="text-xs text-muted-foreground">
            {t('family.monthlyUsage.allocatedHours')}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
            {isError ? '—' : formatHours(allocatedHours)}{' '}
            <span className="text-sm font-medium text-muted-foreground">
              {t('family.monthlyUsage.hoursUnit')}
            </span>
          </dd>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
          <dt className="text-xs text-muted-foreground">
            {t('family.monthlyUsage.usedHours')}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
            {isError ? '—' : formatHours(usedHours)}{' '}
            <span className="text-sm font-medium text-muted-foreground">
              {t('family.monthlyUsage.hoursUnit')}
            </span>
          </dd>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
          <dt className="text-xs text-muted-foreground">
            {t('family.monthlyUsage.remainingHours')}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
            {isError ? '—' : formatHours(remainingHours)}{' '}
            <span className="text-sm font-medium text-muted-foreground">
              {t('family.monthlyUsage.hoursUnit')}
            </span>
          </dd>
        </div>

        {showMileage ? (
          <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
            <dt className="text-xs text-muted-foreground">
              {t('family.monthlyUsage.availableMiles')}
            </dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {isError ? '—' : Number(availableMiles).toFixed(1)}{' '}
              <span className="text-sm font-medium text-muted-foreground">
                {t('family.monthlyUsage.milesUnit')}
              </span>
            </dd>
          </div>
        ) : null}

        {showMileage ? (
          <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
            <dt className="text-xs text-muted-foreground">
              {t('family.monthlyUsage.usedMileage')}
            </dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {isError ? '—' : Number(usedMileage).toFixed(2)}{' '}
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
