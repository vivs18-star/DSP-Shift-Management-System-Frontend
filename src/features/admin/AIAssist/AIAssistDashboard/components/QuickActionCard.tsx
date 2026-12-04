import Button from '@lib/Common/Button';
import { Icon, type IconNameType } from '@lib/Common/Icon';
import { clsx } from 'clsx';

interface QuickActionCardProps {
  icon: IconNameType;
  iconBgClass: string;
  iconColorClass: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}

export const QuickActionCard = ({
  icon,
  iconBgClass,
  iconColorClass,
  title,
  subtitle,
  onClick
}: QuickActionCardProps) => (
  <Button
    variant="none"
    onClick={onClick}
    className="flex! min-w-0 items-center justify-between! gap-2 p-3! border border-border rounded-lg hover:bg-muted text-left! w-full"
  >
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={clsx(
          'w-8 h-8 shrink-0 rounded-full flex items-center justify-center',
          iconBgClass
        )}
      >
        <Icon name={icon} className={clsx('w-4 h-4', iconColorClass)} />
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm text-foreground font-medium">
          {title}
        </div>
        <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
      </div>
    </div>
    <span className="shrink-0 text-xs text-muted-foreground">→</span>
  </Button>
);
