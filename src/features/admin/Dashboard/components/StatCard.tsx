import Icon, { IconNameType } from '@lib/Common/Icon';

interface StatCardProps {
  icon?: IconNameType;
  label: string;
  count: number;
  subtitle: string;
  iconBgClass?: string;
  subtitleClass: string;
  overallCount?: number | string | null;
  overallLabel?: string;
  countClass?: string;
  overallCountClass?: string;
  onClick?: () => void;
  onOverallClick?: () => void;
}

const StatCard = ({
  icon,
  label,
  count,
  subtitle,
  iconBgClass,
  subtitleClass,
  overallCount,
  countClass,
  overallLabel,
  overallCountClass,
  onClick,
  onOverallClick
}: StatCardProps) => {
  const isClickable = typeof onClick === 'function';

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`min-w-0 bg-card border border-border rounded-lg p-4 sm:p-5 ${
        isClickable
          ? 'cursor-pointer transition-colors transition-shadow hover:border-primary hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'
          : ''
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-stretch">
        <div className="flex min-w-0 items-start gap-4 flex-1 lg:pr-4">
          {icon && (
            <div
              className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${iconBgClass}`}
            >
              <Icon name={icon} className="icon-wrapper w-6 h-6 text-white" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm text-muted-foreground mb-1 break-words">
              {label}
            </div>
            <div className={`text-3xl text-foreground mb-1 ${countClass}`}>
              {count}
            </div>
            <div className={`text-xs ${subtitleClass}`}>{subtitle}</div>
          </div>
        </div>
        {overallLabel && (
          <div
            className={`mt-4 min-w-0 border-t border-border pt-3 lg:mt-0 lg:shrink-0 lg:border-t-0 lg:border-l lg:pl-4 lg:pt-0${
              onOverallClick
                ? ' cursor-pointer hover:opacity-80 transition-opacity rounded'
                : ''
            }`}
            onClick={
              onOverallClick
                ? (e) => {
                    e.stopPropagation();
                    onOverallClick();
                  }
                : undefined
            }
          >
            <div className="text-xs text-muted-foreground mb-1 break-words">
              {overallLabel}
            </div>
            <div
              className={`text-2xl text-foreground mb-1 ${overallCountClass}`}
            >
              {overallCount}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
