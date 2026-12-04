import { clsx } from 'clsx';

import { getIncidentSeverityLabel } from '../utils/aiAssistDisplay';

import type { IncidentSeverity } from '../types';

const SEVERITY_STYLES: Record<string, string> = {
  LOW: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
  MEDIUM:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  HIGH: 'bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300',
  CRITICAL: 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300'
};

interface IncidentSeverityBadgeProps {
  severity?: IncidentSeverity | string | null;
  className?: string;
}

export const IncidentSeverityBadge = ({
  severity,
  className
}: IncidentSeverityBadgeProps) => {
  const normalized = (severity ?? 'MEDIUM').toString().toUpperCase();
  const label = getIncidentSeverityLabel(normalized);
  const style = SEVERITY_STYLES[normalized] ?? 'bg-muted text-muted-foreground';

  return (
    <span
      className={clsx(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        style,
        className
      )}
    >
      {label}
    </span>
  );
};

export default IncidentSeverityBadge;
