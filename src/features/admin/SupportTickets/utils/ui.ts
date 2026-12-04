/**
 * Theme-aware typography and surfaces (light + dark).
 * Colors come from the tokens in `styles/figma-tokens.css` only — the brand
 * accent is `dsp-cta` on light backgrounds and `dsp-link` on dark ones.
 */
export const supportTicketText = 'text-foreground';
export const supportTicketTextMuted =
  'text-muted-foreground dark:text-foreground/65';
export const supportTicketMetaText =
  'text-muted-foreground dark:text-foreground/70';
export const supportTicketLink =
  'cursor-pointer font-medium text-dsp-cta underline underline-offset-2 decoration-dsp-cta/40 transition-colors hover:decoration-dsp-cta dark:text-dsp-link dark:decoration-dsp-link/40 dark:hover:decoration-dsp-link';
export const supportTicketAccent =
  'cursor-pointer font-semibold text-dsp-cta transition-colors hover:underline dark:text-dsp-link';

/** Small uppercase label used above field values in the summary panel. */
export const supportTicketSectionLabel =
  'text-[11px] font-semibold uppercase tracking-wide text-muted-foreground dark:text-foreground/55';

export const supportTicketPanelClass =
  'rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(5,45,50,0.04),0_8px_24px_-16px_rgba(5,45,50,0.18)] dark:border-border/80 dark:bg-card/95 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]';
export const supportTicketMessageSurface =
  'rounded-xl border border-border/70 bg-muted/60 p-4 dark:border-border/50 dark:bg-muted/20';
/** Messages authored by the signed-in user get the brand mint tint. */
export const supportTicketOwnMessageSurface =
  'rounded-xl border border-dsp-cta/25 bg-dsp-cta/8 p-4 dark:border-dsp-cta/30 dark:bg-dsp-cta/12';
export const supportTicketNoteSurface =
  'rounded-xl border border-accent-warm/35 bg-accent-warm/10 p-4 dark:border-accent-warm/25 dark:bg-accent-warm/8';

export const supportTicketIconButtonClass =
  'cursor-pointer rounded-lg p-1.5! min-w-0 text-muted-foreground transition-colors hover:bg-dsp-cta/10 hover:text-dsp-cta dark:text-foreground/70 dark:hover:bg-dsp-link/12 dark:hover:text-dsp-link';

export const supportTicketOutlineButtonClass =
  'cursor-pointer rounded-xl border-border bg-card text-foreground shadow-sm transition-colors hover:border-dsp-cta/40 hover:bg-dsp-cta/8 dark:border-border/80 dark:bg-card/90 dark:text-foreground dark:hover:border-dsp-link/40 dark:hover:bg-dsp-link/10';

export const supportTicketBackButtonClass =
  'mb-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:border-border hover:bg-muted/60 hover:text-foreground dark:text-foreground/70 dark:hover:border-border/70 dark:hover:bg-muted/50 dark:hover:text-foreground';

export const supportTicketTabClass = (isActive: boolean) =>
  isActive
    ? 'cursor-pointer border-b-2 border-dsp-cta text-dsp-cta dark:border-dsp-link dark:text-dsp-link'
    : 'cursor-pointer border-b-2 border-transparent text-muted-foreground transition-colors hover:border-border hover:text-foreground dark:text-foreground/60 dark:hover:text-foreground';

export const supportTicketDropZoneClass = (isDragOver: boolean) =>
  `flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-card px-4 py-6 text-center text-sm transition-colors dark:bg-card/80 ${
    isDragOver
      ? 'border-dsp-cta/60 bg-dsp-cta/8 dark:border-dsp-link/50 dark:bg-dsp-link/10'
      : 'border-border hover:border-dsp-cta/40 hover:bg-dsp-cta/5 dark:border-border/70 dark:hover:border-dsp-link/35 dark:hover:bg-dsp-link/8'
  }`;

/** Compact dashed zone for ticket detail sidebar uploads. */
export const supportTicketSidebarDropZoneClass = (isDragOver: boolean) =>
  `flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-card px-3 py-4 text-center text-sm transition-colors dark:bg-card/80 ${
    isDragOver
      ? 'border-dsp-cta/60 bg-dsp-cta/8 dark:border-dsp-link/50 dark:bg-dsp-link/10'
      : 'border-border hover:border-dsp-cta/40 hover:bg-dsp-cta/5 dark:border-border/70 dark:hover:border-dsp-link/35 dark:hover:bg-dsp-link/8'
  }`;

/** Highlight the conversation/internal composer while files are dragged over it. */
export const supportTicketComposerDropClass = (isDragOver: boolean) =>
  isDragOver
    ? 'rounded-xl ring-2 ring-dsp-cta/50 ring-offset-2 ring-offset-background dark:ring-dsp-link/50'
    : '';

export const supportTicketFieldFocusClass =
  'focus:outline-none focus:ring-2 focus:ring-ring/30 dark:focus:ring-ring/40';

export const supportTicketTextareaClass = `w-full resize-y rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground hover:border-dsp-cta/30 focus:border-dsp-cta/50 dark:border-border/70 dark:bg-background/40 dark:placeholder:text-foreground/45 dark:hover:border-dsp-link/30 dark:focus:border-dsp-link/50 ${supportTicketFieldFocusClass}`;

export const supportTicketActivityScrollClass =
  'max-h-64 overflow-y-auto pr-1.5 scrollbar-dsp [scrollbar-gutter:stable]';

/**
 * Tab bodies grow with content up to the panel height (pinned layout footer),
 * then scroll. Parent chain must use flex-1 + min-h-0 to establish the cap.
 * Pair with `flex-1` when the region should fill space above a sticky composer.
 */
export const supportTicketTabScrollClass =
  'min-h-0 overflow-y-auto scrollbar-dsp [scrollbar-gutter:stable]';

/** Summary sidebar scroll — same themed thumb as tab bodies. */
export const supportTicketSidebarScrollClass =
  'xl:max-h-full xl:overflow-y-auto scrollbar-dsp [scrollbar-gutter:stable]';

/** Circular initials avatar used for requesters, assignees and message authors. */
export const supportTicketAvatarClass =
  'inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold uppercase text-primary ring-1 ring-inset ring-primary/15 dark:bg-dsp-link/15 dark:text-dsp-link dark:ring-dsp-link/25';

/**
 * Avatar for rows whose background is set by a parent (e.g. a highlighted
 * select option). Derives its colors from the inherited text color so the
 * initials stay legible on light and dark row backgrounds alike.
 */
export const supportTicketAvatarInheritClass =
  'inline-flex shrink-0 items-center justify-center rounded-full bg-current/15 text-[10px] font-semibold uppercase text-current ring-1 ring-inset ring-current/25';

/**
 * Role pill for rows whose background is set by a parent. Uses the inherited
 * text color instead of a fixed role accent, which would otherwise wash out.
 */
export const supportTicketRoleChipInheritClass =
  'shrink-0 rounded-full bg-current/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-current ring-1 ring-inset ring-current/25';

/** Neutral pill for empty states such as an unassigned ticket. */
export const supportTicketEmptyPillClass =
  'inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-border dark:bg-muted/50 dark:text-foreground/60';

/**
 * Ticket queue table sizing (#1052). The shared Table sizes itself to
 * `min-w-max` and keeps every cell on one line, which pushed the Assignee,
 * Created and Actions columns past the card's right edge at 1440px. The queue
 * instead lets the table shrink to its card, tightens cell padding, and lets
 * long text wrap (subject, category, team) or truncate (people) so every
 * column fits. Narrower screens still scroll sideways inside the card, with a
 * visible themed scrollbar.
 */
export const supportTicketQueueContainerClass = 'scrollbar-dsp';
export const supportTicketQueueTableClass = 'min-w-0!';
export const supportTicketQueueCellPaddingClass = 'px-3!';

export const SUPPORT_TICKET_COLUMN_CLASSES = {
  /** Subject wraps up to its own two-line clamp. */
  subject: 'whitespace-normal! min-w-[160px]',
  /** Short labels (category, team) may wrap onto a second line. */
  wrapText: 'whitespace-normal! min-w-[88px]',
  /** Requester / assignee chips truncate their name past this width. */
  userChip: 'max-w-[150px]'
} as const;

/** Vertical rail that the activity timeline dots hang off. */
export const supportTicketTimelineClass =
  'relative space-y-4 border-l border-border pl-5 dark:border-border/70';
export const supportTicketTimelineDotClass =
  'absolute -left-6 top-1 h-2 w-2 rounded-full bg-dsp-cta ring-4 ring-card dark:bg-dsp-link dark:ring-card';

/** Tile behind an attachment's file icon. */
export const supportTicketAttachmentTileClass =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-dsp-qa-action-circle text-dsp-qa-action-icon dark:bg-dsp-qa-action-circle';

export const supportTicketAttachmentRowClass =
  'group flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-2.5 py-2 text-sm transition-colors hover:border-dsp-cta/35 hover:bg-dsp-cta/5 dark:border-border/60 dark:bg-card/60 dark:hover:border-dsp-link/30 dark:hover:bg-dsp-link/8';
