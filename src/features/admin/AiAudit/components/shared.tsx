import clsx from 'clsx';

import {
  AI_AUDIT_STATUS_LABELS,
  type AiAuditFindingSeverity,
  type AiAuditRunStatus
} from '../types';

const STATUS_CLASSES: Record<AiAuditRunStatus, string> = {
  COMPLETED:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300',
  RUNNING:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300',
  FAILED:
    'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
};

export const AiAuditStatusBadge = ({ status }: { status: string }) => (
  <span
    className={clsx(
      'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
      STATUS_CLASSES[status as AiAuditRunStatus] ??
        'border-aa-card-border bg-background text-muted-foreground'
    )}
  >
    {AI_AUDIT_STATUS_LABELS[status as AiAuditRunStatus] ?? status}
  </span>
);

const SEVERITY_CLASSES: Record<AiAuditFindingSeverity, string> = {
  CRITICAL:
    'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300',
  WARNING:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
  INFO: 'border-aa-card-border bg-background text-muted-foreground'
};

export const AiAuditSeverityBadge = ({ severity }: { severity: string }) => (
  <span
    className={clsx(
      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]',
      SEVERITY_CLASSES[severity as AiAuditFindingSeverity] ??
        SEVERITY_CLASSES.INFO
    )}
  >
    {severity}
  </span>
);

export const AiAuditKpiCard = ({
  label,
  value,
  hint,
  tone = 'default'
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'good' | 'bad';
}) => (
  <div className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
    <p className="text-2xl font-bold tabular-nums leading-none tracking-tight text-foreground">
      {value}
    </p>
    <p className="mt-2 text-[11px] font-medium leading-snug text-muted-foreground">
      {label}
    </p>
    {hint ? (
      <p
        className={clsx(
          'mt-1 text-[11px] font-semibold tabular-nums',
          tone === 'good' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'bad' && 'text-red-600 dark:text-red-400',
          tone === 'default' && 'text-muted-foreground'
        )}
      >
        {hint}
      </p>
    ) : null}
  </div>
);

export const aiAuditButtonClass =
  'inline-flex shrink-0 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60';

export const aiAuditSecondaryButtonClass =
  'inline-flex shrink-0 items-center justify-center rounded-lg border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50';

export const aiAuditInputClass =
  'h-10 w-full rounded-lg border border-aa-card-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

export const AiAuditErrorState = ({
  message,
  onRetry
}: {
  message: string;
  onRetry: () => void;
}) => (
  <div className="rounded-xl border border-aa-card-border bg-aa-card px-5 py-10 text-center shadow-[var(--aa-card-shadow)]">
    <p className="text-sm text-muted-foreground">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className={clsx(aiAuditButtonClass, 'mt-4')}
    >
      Retry
    </button>
  </div>
);
