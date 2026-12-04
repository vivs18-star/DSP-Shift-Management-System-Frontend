import type { DefaultStylesConfig, OptionTypeGlobal } from '@lib/Common/Select';

/** Figma-aligned tokens for DSP All Shifts filter bar. */
export const dspShiftFilterTokens = {
  card: 'rounded-lg border border-border bg-card p-4 dark:border-border dark:bg-dsp-qa-shift-tile',
  header: 'mb-4 flex items-center justify-between gap-3',
  headerTitle:
    'flex items-center gap-1.5 text-xs font-semibold text-foreground',
  headerIcon: 'h-4 w-4 text-foreground',
  clearButton:
    'text-xs font-semibold text-foreground transition-colors hover:text-dsp-link',
  fieldsRow: 'flex flex-col flex-wrap gap-3 sm:flex-row sm:items-end',
  field: 'w-full sm:w-auto sm:min-w-[12rem] sm:max-w-[15rem]',
  statusField:
    'w-full sm:min-w-[12rem] sm:flex-1 sm:basis-[14rem] sm:max-w-[32rem]',
  dateField: 'w-full sm:w-auto sm:min-w-[9.5rem] sm:max-w-[12.5rem]',
  filterLabel: 'block text-[12px] font-semibold text-grey500 mb-[5px]',
  filterSelectWrap:
    '[&_.react-select__control]:!min-h-[36px] [&_.react-select__control]:!h-[36px] [&_.react-select__value-container]:!py-0 dark:[&_.react-select__control]:!border-border dark:[&_.react-select__control]:!bg-background',
  filterMultiSelectWrap:
    '[&_.react-select__control]:!min-h-[36px] [&_.react-select__control]:!h-auto [&_.react-select__value-container]:!py-1 dark:[&_.react-select__control]:!border-border dark:[&_.react-select__control]:!bg-background',
  filterDateInput:
    '!h-9 !min-h-[36px] !max-h-9 !rounded-lg !border-border !bg-card !py-0 !px-3 !pr-9 !text-xs sm:!text-xs !leading-9 placeholder:!text-xs placeholder:!text-muted-foreground focus:!outline-1 focus:!outline-border focus:!border-border shadow-none dark:!border-border dark:!bg-background dark:!text-foreground',
  filterDateIconSize: 'icon-wrapper h-4 w-4 text-muted-foreground',
  activeFiltersRow:
    'mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 dark:border-border/80',
  activeFiltersLabel: 'text-xs font-medium text-muted-foreground',
  activeFilterChip:
    'inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 py-1 pl-2.5 pr-1 text-xs text-foreground dark:border-border dark:bg-muted',
  activeFilterRemove:
    'inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:hover:bg-background'
} as const;

const sharedControlStyles = (
  base: Record<string, unknown>,
  state: { isFocused: boolean }
) => ({
  ...base,
  minHeight: '36px',
  height: '36px',
  background: 'var(--card)',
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
});

export const dspShiftFilterSelectStyles: DefaultStylesConfig<OptionTypeGlobal> =
  {
    control: sharedControlStyles,
    valueContainer: (base) => ({
      ...base,
      padding: '2px 8px',
      height: '32px'
    }),
    singleValue: (base) => ({
      ...base,
      fontSize: '12px',
      lineHeight: '24px',
      color: 'var(--foreground)'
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
      overflow: 'hidden',
      border: '1px solid var(--border)',
      background: 'var(--card)',
      boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.08)'
    }),
    menuList: (base) => ({
      ...base,
      padding: 0
    })
  };

/** Chip-style multi select — matches shared Select used in Assign Clients. */
export const dspShiftFilterMultiSelectStyles: DefaultStylesConfig<OptionTypeGlobal> =
  {
    control: (base, state) => ({
      ...sharedControlStyles(base, state),
      minHeight: '36px',
      height: 'auto',
      alignItems: 'center'
    }),
    valueContainer: (base) => ({
      ...base,
      padding: '4px 8px',
      minHeight: '28px',
      flexWrap: 'wrap',
      gap: '2px'
    }),
    multiValue: (base) => ({
      ...base,
      borderRadius: '6px',
      background: 'var(--muted)',
      margin: '1px 2px 1px 0'
    }),
    multiValueLabel: (base) => ({
      ...base,
      fontSize: '11px',
      color: 'var(--foreground)',
      padding: '1px 4px'
    }),
    multiValueRemove: (base) => ({
      ...base,
      color: 'var(--muted-foreground)',
      ':hover': {
        background: 'transparent',
        color: 'var(--foreground)'
      }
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
      overflow: 'hidden',
      border: '1px solid var(--border)',
      background: 'var(--card)',
      boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.08)'
    }),
    menuList: (base) => ({
      ...base,
      padding: 0
    })
  };
