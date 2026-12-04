import type { ReactNode } from 'react';

import clsx from 'clsx';

type DspBadgeVariant = 'success' | 'warning' | 'neutral' | 'info';

type DspBadgeProps = {
  children: ReactNode;
  variant?: DspBadgeVariant;
  className?: string;
};

const variantClasses: Record<DspBadgeVariant, string> = {
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/20 text-warning-foreground',
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-dsp-link/15 text-dsp-link'
};

const DspBadge = ({
  children,
  variant = 'neutral',
  className
}: DspBadgeProps) => (
  <span
    className={clsx(
      'inline-flex items-center rounded px-2 py-1 text-xs font-medium',
      variantClasses[variant],
      className
    )}
  >
    {children}
  </span>
);

export default DspBadge;
