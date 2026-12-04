import { Icon, type IconNameType } from '@lib/Common/Icon';
import { clsx } from 'clsx';

interface StatsCardProps {
  icon: IconNameType;
  iconBgClass: string;
  iconColorClass: string;
  value: number | string;
  label: string;
}

export const StatsCard = ({
  icon,
  iconBgClass,
  iconColorClass,
  value,
  label
}: StatsCardProps) => (
  <div className="bg-card border border-border rounded-lg p-4">
    <div className="flex items-center gap-3">
      <div
        className={clsx(
          'w-10 h-10 rounded-full flex items-center justify-center',
          iconBgClass
        )}
      >
        <Icon name={icon} className={clsx('', iconColorClass)} />
      </div>
      <div>
        <div className="text-2xl text-foreground font-medium">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  </div>
);
