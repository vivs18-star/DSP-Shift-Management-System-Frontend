import type { ReactNode } from 'react';

import DashboardCard from './DashboardCard';

type DashboardBottomRowCardProps = {
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  compact?: boolean;
};

const DashboardBottomRowCard = ({
  header,
  footer,
  children,
  compact
}: DashboardBottomRowCardProps) => (
  <DashboardCard
    padding={compact ? 'sm' : 'md'}
    className="flex h-full flex-col"
  >
    <div className="mb-2 shrink-0 md:mb-4">{header}</div>
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">{children}</div>
      <div className="mt-4 min-h-5 shrink-0 hidden">
        {footer ?? <span className="block h-5" aria-hidden />}
      </div>
    </div>
  </DashboardCard>
);

export default DashboardBottomRowCard;
