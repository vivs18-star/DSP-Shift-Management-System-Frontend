import { useEffect, useState } from 'react';

const STAGES = ['Understanding question', 'Gathering data', 'Building report'];

function stageForElapsed(elapsedSeconds: number): number {
  if (elapsedSeconds < 4) return 0;
  if (elapsedSeconds < 25) return 1;
  return 2;
}

interface AnalyticsProgressProps {
  onCancel: () => void;
}

/** Stage stepper + elapsed timer, shown while a report is generating. */
export const AnalyticsProgress = ({ onCancel }: AnalyticsProgressProps) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, []);

  const activeStage = stageForElapsed(elapsed);

  return (
    <div
      className="rounded-xl border border-aa-card-border bg-aa-card px-5 py-4 shadow-[var(--aa-card-shadow)]"
      role="status"
      aria-label="Generating report"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-aa-section-label">
          Generating report · {elapsed}s
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center rounded-lg border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Cancel report generation"
        >
          Cancel
        </button>
      </div>

      <ol className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-4">
        {STAGES.map((stage, index) => (
          <li
            key={stage}
            className={`flex items-center gap-2 text-xs ${
              index <= activeStage
                ? 'font-semibold text-foreground'
                : 'text-muted-foreground'
            }`}
            aria-current={index === activeStage ? 'step' : undefined}
          >
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                index < activeStage
                  ? 'bg-primary text-primary-foreground'
                  : index === activeStage
                    ? 'animate-pulse bg-primary/70 text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
              }`}
            >
              {index + 1}
            </span>
            {stage}
          </li>
        ))}
      </ol>

      {elapsed >= 15 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Still working — complex questions can take up to a minute.
        </p>
      ) : null}
    </div>
  );
};

export default AnalyticsProgress;
