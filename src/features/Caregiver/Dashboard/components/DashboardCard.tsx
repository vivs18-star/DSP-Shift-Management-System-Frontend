import type { ReactNode } from 'react';

import clsx from 'clsx';

import { dspDashboardTokens } from '../utils/dashboardTokens';

type DashboardCardProps = {
  children: ReactNode;
  className?: string;
  padding?: 'sm' | 'md';
};

const DashboardCard = ({
  children,
  className,
  padding = 'md'
}: DashboardCardProps) => (
  <div
    className={clsx(
      dspDashboardTokens.cardRadius,
      'border border-mediumDarkBorder rounded-[8px] bg-white dark:bg-base400 dark:border-base200',
      padding === 'md' ? dspDashboardTokens.cardPadding : 'p-[16px]',
      className
    )}
  >
    {children}
  </div>
);

export default DashboardCard;
