import type { DefaultStylesConfig, OptionTypeGlobal } from '@lib/Common/Select';

/** Figma-aligned compact select for DSP Forms filters (36px control). */
export const dspFormsFilterSelectStyles: DefaultStylesConfig<OptionTypeGlobal> =
  {
    control: (base, state) => ({
      ...base,
      minHeight: '36px',
      height: '36px',
      backgroundColor: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: '8px',
      boxShadow: 'none',
      cursor: 'pointer',
      '&:hover': {
        borderColor: 'var(--border)'
      },
      ...(state.isFocused
        ? {
            outline: '1px solid var(--border)',
            borderColor: 'var(--border)'
          }
        : {})
    }),
    valueContainer: (base) => ({
      ...base,
      padding: '2px 8px',
      height: '32px'
    }),
    singleValue: (base) => ({
      ...base,
      fontSize: '12px',
      lineHeight: '24px',
      color: 'var(--muted-foreground)'
    }),
    placeholder: (base) => ({
      ...base,
      fontSize: '12px',
      color: 'var(--muted-foreground)'
    }),
    dropdownIndicator: (base) => ({
      ...base,
      paddingRight: '8px',
      paddingLeft: '4px'
    }),
    option: (base, state) => ({
      ...base,
      fontSize: '12px',
      padding: '8px 12px',
      backgroundColor: state.isSelected
        ? 'var(--primary)'
        : state.isFocused
          ? 'var(--muted)'
          : 'var(--card)',
      color: state.isSelected
        ? 'var(--primary-foreground)'
        : 'var(--foreground)'
    }),
    menu: (base) => ({
      ...base,
      borderRadius: '8px',
      overflow: 'hidden',
      backgroundColor: 'var(--card)',
      zIndex: 10100
    }),
    menuList: (base) => ({
      ...base,
      backgroundColor: 'var(--card)'
    })
  };

export const dspFormsTokens = {
  pageRoot:
    'flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden',
  pageHeader: 'relative z-20 shrink-0 bg-surface md:bg-background',
  filtersPanel:
    'relative z-30 border border-mediumDarkBorder rounded-[8px] p-[20px] bg-white dark:bg-base400 dark:border-base200',
  tabsRow:
    'relative z-10 flex shrink-0 items-center gap-0 mt-[10px] pb-[16px] bg-surface md:bg-background max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden',
  listScroll:
    'relative z-0 min-h-0 flex-1 overflow-y-auto overscroll-contain',
  listInner: 'flex flex-col gap-[10px] pb-2',
  paginationBar:
    'relative z-20 shrink-0 border-t border-mediumDarkBorder bg-surface pt-3 pb-1 dark:border-base200 md:bg-background',
  /**
   * Keeps the pagination controls clear of the floating Help Chat button
   * (56px FAB pinned 16px from the viewport's right edge, #1088): the bar
   * reserves FAB size + edge margin + 8px gap on its right side.
   */
  paginationFabClearance: 'pr-[80px]',
  /** Form-card meta line: "Assigned: <date> • Due: -" (#1088). */
  formCardMeta:
    'inline-flex flex-wrap items-center gap-x-1 text-[10px] text-grey500 font-medium',
  pageCard: 'rounded-xl border border-border bg-card text-card-foreground',
  sectionCard: 'rounded-lg border border-border bg-background/35 p-3 sm:p-4',
  summaryIconTile:
    'flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-md bg-dsp-brand p-3',
  summaryIcon: 'h-9 w-9',
  summaryStatTile:
    'border border-mediumDarkBorder rounded-[8px] p-[8px] flex items-center gap-[10px] dark:border-transparent dark:bg-surface',
  summaryStatIcon: 'size-[24px]',
  filterLabel:
    'mb-1 block text-xs font-semibold capitalize text-card-foreground',
  filterSelectWrap:
    '[&_.react-select__control]:!min-h-[36px] [&_.react-select__control]:!h-[36px] [&_.react-select__value-container]:!py-0 [&_.downArrow]:dark:stroke-[#ffffff]',
  searchInput:
    'flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2',
  formCard: 'rounded-xl border border-border bg-card p-4 sm:p-5',
  formCardIconPending:
    'bg-[#FEEEE7] text-[#E17A19] dark:bg-amber-950/50 dark:text-amber-300',
  formCardIconSubmitted:
    'bg-peach-50 text-dsp-link dark:bg-peach-600/20 dark:text-dsp-link',
  formCardIconDraft:
    'bg-grey500/10 text-grey500 dark:bg-base500 dark:text-grey300',
  formCardIconTile: 'size-[30px] rounded-full shrink-0',
  formCardIcon: 'size-[30px] p-1.75 rounded-[4px] shrink-0',
  formCardActions:
    'flex w-[150px] shrink-0 items-center justify-center self-stretch',
  formCardMenuButton:
    'flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-card-foreground',
  formCardMenuIcon: 'h-6 w-6',
  startFormButton:
    'min-h-[28px] inline-flex items-center cursor-pointer text-[10px] font-medium py-1 pl-2.5 pr-1.75 rounded-[6px] bg-dsp-cta text-on-brand',
  viewSubmissionButton:
    'min-h-[28px] inline-flex items-center cursor-pointer text-[10px] font-medium py-1 pl-2.5 pr-1.75 rounded-[6px] bg-white text-grey500 border border-mediumDarkBorder hover:bg-grey100 dark:border-base200 dark:bg-base400 dark:hover:bg-base200'
} as const;
