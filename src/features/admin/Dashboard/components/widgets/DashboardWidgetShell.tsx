import type { ReactNode } from 'react';

type DashboardWidgetShellProps = {
  icon: string;
  title: string;
  subtitle?: string;
  viewAllLabel?: string;
  onViewAll?: () => void;
  isLoading?: boolean;
  loadingLabel: string;
  emptyLabel?: string;
  isEmpty?: boolean;
  children: ReactNode;
};

const DashboardWidgetShell = ({
  icon,
  title,
  subtitle,
  viewAllLabel,
  onViewAll,
  isLoading,
  loadingLabel,
  emptyLabel,
  isEmpty,
  children
}: DashboardWidgetShellProps) => (
  <div className="rounded-xl border border-border bg-card p-5">
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-base">
          {icon}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle ? (
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          ) : null}
        </div>
      </div>
      {viewAllLabel && onViewAll ? (
        <button
          type="button"
          onClick={onViewAll}
          className="cursor-pointer text-xs font-medium text-primary hover:underline"
        >
          {viewAllLabel}
        </button>
      ) : null}
    </div>

    {isLoading ? (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {loadingLabel}
      </p>
    ) : isEmpty ? (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </p>
    ) : (
      children
    )}
  </div>
);

export default DashboardWidgetShell;
