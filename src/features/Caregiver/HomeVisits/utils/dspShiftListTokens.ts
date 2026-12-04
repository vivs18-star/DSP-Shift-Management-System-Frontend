/** Figma-aligned tokens for DSP All Shifts list rows. */
export const dspShiftListTokens = {
  sectionCard:
    'rounded-lg border border-border bg-card p-4 sm:p-5 dark:border-border dark:bg-dsp-qa-shift-tile',
  list: 'min-h-[200px] space-y-2 dark:divide-y dark:divide-border/70 dark:space-y-0',
  row: 'rounded-lg border border-border bg-card px-4 py-3 shadow-sm dark:rounded-none dark:border-0 dark:bg-transparent dark:px-0 dark:py-4 dark:shadow-none',
  rowGrid:
    'grid grid-cols-1 items-center gap-4 xl:grid-cols-[minmax(200px,1.2fr)_minmax(168px,0.95fr)_minmax(0,1.45fr)_minmax(148px,0.9fr)_auto] xl:gap-6',
  avatar:
    'size-[60px] border border-mediumDarkBorder rounded-full flex items-center justify-center text-[24px] text-grey500 lg:size-[50px] lg:shrink-0 lg:text-[20px] lg:text-primary lg:bg-grey100 lg:border-transparent dark:border-transparent dark:bg-dsp-hub-accent-surface dark:text-primary dark:lg:bg-dsp-hub-accent-surface dark:lg:text-primary',
  avatarAlt:
    'size-[60px] border border-mediumDarkBorder rounded-full flex items-center justify-center text-[24px] text-grey500 lg:size-[50px] lg:shrink-0 lg:text-[20px] lg:text-primary lg:bg-grey100 lg:border-transparent dark:border-transparent dark:bg-peach-500/15 dark:text-primary dark:lg:bg-peach-500/15 dark:lg:text-primary',
  clientName: 'truncate text-sm font-semibold text-foreground',
  serviceBadge:
    'mt-0.5 inline-flex rounded-md bg-peach-50 px-2 py-0.5 text-[11px] font-medium leading-tight text-dsp-link dark:bg-transparent dark:px-0 dark:py-0 dark:text-dsp-link/80',
  metaIcon: 'icon-wrapper mt-0.5 h-4 w-4 shrink-0 text-muted-foreground',
  metaText: 'text-sm font-medium leading-snug text-foreground',
  metaSubtext: 'mt-0.5 text-xs leading-snug text-muted-foreground',
  locationText: 'line-clamp-2 text-sm leading-snug text-muted-foreground',
  statusBadge:
    'inline-flex text-[10px] py-[3px] px-[10px] rounded-[6px] mb-1 lg:mb-2',
  statusSubtitle: 'text-[10px] text-grey500',
  viewDetailsButton:
    'inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted/40 dark:border-muted-foreground/30 dark:bg-transparent dark:hover:bg-muted/30'
} as const;
