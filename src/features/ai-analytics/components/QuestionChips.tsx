import type { AnalyticsSuggestion } from '../types';

interface QuestionChipsProps {
  suggestions: AnalyticsSuggestion[];
  disabled?: boolean;
  onSelect: (value: string) => void;
  compact?: boolean;
}

export const QuestionChips = ({
  suggestions,
  disabled,
  onSelect,
  compact = false
}: QuestionChipsProps) => (
  <div
    className={`flex min-w-0 gap-2 overflow-x-auto pb-0.5 ${
      compact ? 'flex-nowrap' : 'flex-wrap'
    }`}
  >
    {suggestions.map((suggestion) => (
      <button
        key={`${suggestion.label}-${suggestion.value}`}
        type="button"
        disabled={disabled}
        onClick={() => onSelect(suggestion.value)}
        className="shrink-0 whitespace-nowrap rounded-full border border-aa-card-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        {suggestion.label}
      </button>
    ))}
  </div>
);

export default QuestionChips;
