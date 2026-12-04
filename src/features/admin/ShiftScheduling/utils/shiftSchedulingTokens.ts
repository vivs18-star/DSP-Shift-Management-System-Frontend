/** Admin shift scheduling calendar surface tokens (aligned with primary theme). */
export const shiftSchedulingTokens = {
  pageBg: 'bg-background',
  pageShell: 'flex min-h-0 flex-1 flex-col gap-3 overflow-hidden',
  toolbarSurface: 'shrink-0 bg-card',
  mainGrid:
    'grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[1fr_380px]',
  calendarColumn: 'flex min-h-0 h-full flex-col overflow-hidden',
  calendarSurface:
    'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm',
  calendarHeader:
    'grid shrink-0 grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground',
  calendarGrid: 'grid min-h-0 flex-1 grid-cols-7',
  calendarCell:
    'relative flex min-h-0 h-full w-full cursor-pointer flex-col overflow-hidden border-b border-r border-border p-1.5 text-left transition-all hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50 sm:p-2',
  calendarCellMuted: 'bg-muted/15 opacity-70',
  calendarCellPast: 'bg-muted/10 text-muted-foreground',
  calendarCellSelected:
    'z-[1] !border-2 !border-primary bg-primary/10 shadow-[inset_0_0_0_1px_rgba(5,45,50,0.08)] dark:shadow-[inset_0_0_0_1px_rgba(6,203,111,0.12)]',
  calendarCellToday: 'bg-dsp-link/8',
  calendarEvents: 'mt-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden',
  todayCircle:
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold sm:h-7 sm:w-7 sm:text-sm',
  eventCard:
    'rounded border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-left w-full shrink-0 cursor-pointer hover:border-primary/35 hover:bg-primary/15 transition-colors sm:px-2 sm:py-1',
  eventDot: 'mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-dsp-link',
  viewPillActive: 'bg-primary text-primary-foreground shadow-sm',
  viewPillIdle: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  calendarToolbarRow: 'flex min-w-0 flex-wrap items-center gap-2',
  calendarNavButton:
    'h-[50px] min-w-[40px] !border-0 !bg-transparent !px-2 !py-0 shadow-none hover:!bg-muted/60 focus-visible:ring-2 focus-visible:ring-primary/30',
  calendarNavIcon: 'text-xl font-bold leading-none text-foreground',
  calendarTodayButton: 'h-[50px] shrink-0 !py-0',
  calendarSelectWrap:
    'h-[50px] [&_.react-select__control]:!min-h-[50px] [&_.react-select__control]:!h-[50px]',
  calendarSelectMonth: 'h-[50px] w-[160px]',
  calendarSelectYear: 'h-[50px] w-[100px]',
  viewToggleGroup:
    'flex h-[50px] shrink-0 items-stretch rounded-lg border border-border bg-muted/30 p-1',
  viewToggleButton:
    'flex h-full min-w-[72px] items-center justify-center rounded-md px-4 text-sm font-medium capitalize transition-colors',
  scopeToolbarRow: 'flex shrink-0 flex-wrap items-center gap-3',
  scopeToggleGroup:
    'flex h-[50px] shrink-0 items-stretch rounded-lg border border-border bg-muted/30 p-1',
  scopeToggleButton:
    'flex h-full min-w-[96px] items-center justify-center rounded-md px-4 text-sm font-medium transition-colors',
  scopeSelectWrap:
    'h-[50px] min-w-[220px] flex-1 max-w-md [&_.react-select__control]:!min-h-[50px] [&_.react-select__control]:!h-[50px]',
  sidebar:
    'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm lg:rounded-xl',
  sidebarScroll: 'min-h-0 flex-1 overflow-y-auto',
  sidebarFooter: 'shrink-0 border-t border-border pt-4',
  statusBadge:
    'rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary',
  slotRow: 'bg-background',
  listSurface:
    'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm',
  listScroll: 'min-h-0 flex-1 overflow-y-auto p-3'
};
