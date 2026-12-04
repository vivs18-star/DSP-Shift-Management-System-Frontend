import type { SchedulingScopeMode } from '../types';

type Props = {
  scopeMode: SchedulingScopeMode;
};

export default function SchedulingEmptyState({ scopeMode }: Props) {
  const message =
    scopeMode === 'client'
      ? 'Select a client to view and manage their schedule.'
      : 'Select a DSP to view their scheduled visits across clients.';

  return (
    <div className="flex min-h-[280px] flex-1 items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 py-12">
      <p className="max-w-md text-center text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
