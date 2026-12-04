export const AnalyticsTypingIndicator = () => (
  <div className="flex items-start gap-3">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      AI
    </div>
    <div className="rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3 shadow-sm">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        Preparing your report…
      </p>
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.2s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.1s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70" />
      </div>
    </div>
  </div>
);

export default AnalyticsTypingIndicator;
