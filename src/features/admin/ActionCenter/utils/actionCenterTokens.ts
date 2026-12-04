import type { DefaultStylesConfig, OptionTypeGlobal } from '@lib/Common/Select';

/** Figma-aligned compact select for Action Center filters (36px control). */
export const actionCenterFilterSelectStyles: DefaultStylesConfig<OptionTypeGlobal> =
  {
    control: (base, state) => ({
      ...base,
      minHeight: '36px',
      height: '36px',
      background: 'var(--background)',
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
      background: state.isSelected
        ? 'var(--primary-light)'
        : state.isFocused
          ? 'var(--muted)'
          : 'transparent',
      color: state.isSelected
        ? 'var(--primary-foreground)'
        : 'var(--foreground)'
    }),
    menu: (base) => ({
      ...base,
      borderRadius: '8px',
      overflow: 'hidden'
    })
  };

export const actionCenterTokens = {
  pageCard: '',
  sectionCard: 'rounded-lg border border-border bg-background/35 p-3 sm:p-4',
  summaryIconTile:
    'flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-md bg-dsp-brand p-3',
  summaryIcon: 'h-9 w-9',
  summaryStatTile:
    'flex min-w-[90px] items-center gap-2 rounded-xl bg-muted px-2 py-1.5 shadow-sm border border-border sm:min-w-[112px] sm:gap-3.5 sm:px-3 sm:py-2',
  summaryStatIcon: 'size-[24px]',
  mobileStatsRow: 'grid grid-cols-3 gap-2',
  mobileStatTile:
    'border border-mediumDarkBorder rounded-[8px] p-[8px] flex items-start gap-1.5 min-w-0 dark:border-transparent dark:bg-surface sm:items-center sm:gap-[10px]',
  mobileStatIcon: 'size-[20px] shrink-0 sm:size-[24px]',
  mobileStatValue: 'text-[16px] font-bold leading-none grey500',
  mobileStatLabel:
    'text-[10px] leading-tight text-grey400 mt-0.5 whitespace-normal break-words sm:text-[11px]',
  advancedFiltersMobilePad: 'max-md:pb-14',
  filterLabel:
    'mb-1 block text-xs font-semibold capitalize text-card-foreground',
  filterSelectWrap:
    '[&_.react-select__control]:!min-h-[36px] [&_.react-select__control]:!h-[36px] [&_.react-select__value-container]:!py-0',
  searchInput:
    'flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2',
  itemCard: 'rounded-xl border border-border bg-card p-4 sm:p-5',
  itemCardIconTile: 'size-[30px] rounded-full shrink-0',
  itemCardIcon: 'size-full p-1.75',
  itemCardActions:
    'flex w-[100px] shrink-0 flex-col items-end justify-between self-stretch',
  priorityPill:
    'inline-flex h-[18px] items-center rounded-md px-2.5 text-[10px] font-medium',
  statusPill:
    'inline-flex h-[18px] items-center rounded-md px-2.5 text-[10px] font-medium',
  ctaButton:
    'inline-flex h-[22px] w-full items-center justify-center rounded-md bg-dsp-cta px-3 text-[10px] font-semibold text-on-brand transition hover:opacity-90',
  mobileCardCtaLink:
    'inline-flex shrink-0 items-center gap-1 text-xs font-medium text-success700 transition hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
  mobileCardMetaRow:
    'flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-card-foreground',
  secondaryCtaButton:
    'inline-flex h-[22px] w-full items-center justify-center rounded-md border border-border bg-card px-3 text-[10px] font-semibold text-card-foreground transition hover:bg-muted',
  tabBadge:
    'inline-flex items-center justify-center min-w-[16px] min-h-[16px] pt-[2px] rounded-[50px] text-[8px] leading-[8px]',
  tabBadgeAlert: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400',
  tabBadgeTask:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  tabBadgeMessage:
    'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
  tabBadgeTraining:
    'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  tabBadgeDefault: 'bg-muted text-card-foreground',
  advancedDateInput: '',
  tabActiveUnderline:
    'absolute bottom-0 left-0 h-[2px] w-full rounded-full bg-success700',
  tabsContainer:
    'flex items-center gap-0 mt-[10px] pb-[16px] max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden',
  tabButton:
    'relative min-h-[34px] cursor-pointer text-[12px] text-grey500 px-[18px] py-[6px]'
} as const;
