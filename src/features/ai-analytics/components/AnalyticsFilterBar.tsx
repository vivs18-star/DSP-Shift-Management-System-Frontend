export type AnalyticsTimeWindow = 'this_week' | 'last_week' | 'this_month';

interface AnalyticsFilterBarProps {
  timeWindow: AnalyticsTimeWindow;
  onTimeWindowChange: (value: AnalyticsTimeWindow) => void;
  disabled?: boolean;
}

const OPTIONS: Array<{ value: AnalyticsTimeWindow; label: string }> = [
  { value: 'this_week', label: 'This week' },
  { value: 'last_week', label: 'Last week' },
  { value: 'this_month', label: 'This month' }
];

export const AnalyticsFilterBar = ({
  timeWindow,
  onTimeWindowChange,
  disabled
}: AnalyticsFilterBarProps) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="text-xs font-medium text-muted-foreground">Time window</span>
    {OPTIONS.map((option) => (
      <button
        key={option.value}
        type="button"
        disabled={disabled}
        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
          timeWindow === option.value
            ? 'border-primary bg-primary text-primary-foreground shadow-sm'
            : 'border-aa-card-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5'
        } disabled:cursor-not-allowed disabled:opacity-50`}
        onClick={() => onTimeWindowChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default AnalyticsFilterBar;
