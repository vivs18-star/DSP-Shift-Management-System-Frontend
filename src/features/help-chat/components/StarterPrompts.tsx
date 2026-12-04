type StarterPromptsProps = {
  prompts: string[];
  onSelect: (prompt: string) => void;
  disabled?: boolean;
};

const StarterPrompts = ({
  prompts,
  onSelect,
  disabled = false
}: StarterPromptsProps) => {
  if (prompts.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {prompts.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-xs text-text transition hover:bg-surface-secondary disabled:opacity-60 sm:text-sm"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
};

export default StarterPrompts;
