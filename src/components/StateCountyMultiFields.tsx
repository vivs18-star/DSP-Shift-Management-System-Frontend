import { useEffect, useMemo, useRef, useState } from 'react';

import { locationsRepository } from '@api/repositories/locations';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import {
  Control,
  Controller,
  FieldValues,
  Path,
  UseFormSetValue,
  useWatch
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  ActionMeta,
  components as selectComponents,
  GroupBase,
  MenuListProps,
  MultiValue,
  SingleValue,
  StylesConfig
} from 'react-select';

import {
  findStateOptionByName,
  toLocationSelectOptions,
  useLocationCounties,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import {
  normalizeUserStateCounties,
  UserStateCountyEntry
} from '@/constants/userStateCounties';

const VISIBLE_COUNTY_CHIP_LIMIT = 3;

const countyOptionStyles: StylesConfig<
  OptionTypeGlobal,
  true,
  GroupBase<OptionTypeGlobal>
>['option'] = (base, state) => ({
  ...base,
  backgroundColor: state.isFocused ? 'var(--muted)' : 'var(--card)',
  color: 'var(--foreground)',
  ':active': {
    backgroundColor: state.isFocused ? 'var(--muted)' : 'var(--card)'
  },
  '&:hover': {
    backgroundColor: 'var(--muted)',
    color: 'var(--foreground)'
  }
});

function countyControlStyles(
  base: Record<string, unknown>,
  state: { isFocused: boolean },
  heightPx: string
) {
  return {
    ...base,
    minHeight: heightPx,
    height: heightPx,
    borderRadius: heightPx === '34px' ? '8px' : '10px',
    borderColor: state.isFocused ? 'var(--primarybtn)' : 'var(--border)',
    boxShadow: state.isFocused ? '0 0 0 1px var(--primarybtn)' : 'none',
    outline: 'none',
    '&:hover': {
      borderColor: state.isFocused ? 'var(--primarybtn)' : 'var(--border)'
    }
  };
}

const countyMultiSelectStyles: StylesConfig<
  OptionTypeGlobal,
  true,
  GroupBase<OptionTypeGlobal>
> = {
  option: countyOptionStyles,
  control: (base, state) => countyControlStyles(base, state, '40px'),
  valueContainer: (base) => ({
    ...base,
    padding: '0 10px',
    fontSize: '13px'
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: '13px'
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    fontSize: '13px'
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: '40px'
  })
};

/** Matches inline row height (~county chips + Edit link). */
const countyMultiSelectCompactStyles: StylesConfig<
  OptionTypeGlobal,
  true,
  GroupBase<OptionTypeGlobal>
> = {
  option: countyOptionStyles,
  control: (base, state) => countyControlStyles(base, state, '34px'),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
    fontSize: '12px'
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: '12px'
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
    fontSize: '12px'
  }),
  dropdownIndicator: (base) => ({
    ...base,
    padding: '0 6px 0 0'
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: '34px'
  })
};

function CountyOptionCheckbox({
  checked,
  indeterminate = false
}: {
  checked: boolean;
  indeterminate?: boolean;
}) {
  return (
    <span
      className={clsx(
        'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border border-border bg-background',
        checked && 'border-primary'
      )}
      aria-hidden="true"
    >
      {checked ? (
        indeterminate ? (
          <span className="h-0.5 w-2.5 rounded-full bg-primary" />
        ) : (
          <Icon name="check" className="h-3 w-3 stroke-primary stroke-[2.5]" />
        )
      ) : null}
    </span>
  );
}

function CountyMenuOptionRow({
  option,
  isSelected,
  onToggle
}: {
  option: OptionTypeGlobal;
  isSelected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={isSelected}
      className={clsx(
        'flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-foreground hover:bg-muted',
        isSelected && 'bg-muted/40'
      )}
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onClick={onToggle}
    >
      <CountyOptionCheckbox checked={isSelected} />
      <span className="min-w-0 flex-1 truncate">
        {option.label ?? option.value}
      </span>
    </button>
  );
}

function CountyMenuList(
  props: MenuListProps<OptionTypeGlobal, true, GroupBase<OptionTypeGlobal>>
) {
  const { t } = useTranslation('common');
  const selectProps = props.selectProps as {
    onChange: (
      value: MultiValue<OptionTypeGlobal>,
      actionMeta: ActionMeta<OptionTypeGlobal>
    ) => void;
    inputValue?: string;
    options: readonly OptionTypeGlobal[];
    locationSelectAllLabel?: string;
    locationNoMatchingLabel?: string;
    serverSideSearch?: boolean;
    isLoadingMore?: boolean;
  };
  const selectAllLabel =
    selectProps.locationSelectAllLabel ?? t('location.selectAllCounties');
  const noMatchingLabel =
    selectProps.locationNoMatchingLabel ?? t('location.noMatchingCounties');

  const allOptions = [...(selectProps.options ?? [])];
  const search = (selectProps.inputValue ?? '').trim().toLowerCase();
  const visibleOptions =
    selectProps.serverSideSearch || !search
      ? allOptions
      : allOptions.filter((option) =>
          (option.label ?? option.value).toLowerCase().includes(search)
        );

  const selected = props.getValue() as OptionTypeGlobal[];
  const selectedValues = new Set(selected.map((option) => option.value));
  const allSelected =
    allOptions.length > 0 &&
    allOptions.every((option) => selectedValues.has(option.value));
  const someSelected =
    allOptions.some((option) => selectedValues.has(option.value)) &&
    !allSelected;

  const applySelection = (
    next: OptionTypeGlobal[],
    action: ActionMeta<OptionTypeGlobal>['action']
  ) => {
    selectProps.onChange(next, {
      action,
      option: undefined
    } as ActionMeta<OptionTypeGlobal>);
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      applySelection([], 'clear');
      return;
    }
    applySelection([...allOptions], 'select-option');
  };

  const toggleOption = (option: OptionTypeGlobal) => {
    const isSelected = selectedValues.has(option.value);
    const next = isSelected
      ? selected.filter((item) => item.value !== option.value)
      : [...selected, option];
    applySelection(next, isSelected ? 'deselect-option' : 'select-option');
  };

  return (
    <div>
      {allOptions.length > 0 ? (
        <button
          type="button"
          className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left text-sm text-foreground hover:bg-muted"
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={toggleSelectAll}
        >
          <CountyOptionCheckbox
            checked={allSelected || someSelected}
            indeterminate={someSelected}
          />
          <span className="font-medium">{selectAllLabel}</span>
        </button>
      ) : null}
      <selectComponents.MenuList {...props}>
        {visibleOptions.length > 0 ? (
          visibleOptions.map((option) => (
            <CountyMenuOptionRow
              key={option.value}
              option={option}
              isSelected={selectedValues.has(option.value)}
              onToggle={() => toggleOption(option)}
            />
          ))
        ) : (
          <div className="px-4 py-3 text-sm text-muted-foreground">
            {noMatchingLabel}
          </div>
        )}
        {selectProps.isLoadingMore ? (
          <div className="px-4 py-2 text-xs text-muted-foreground">
            {t('location.loadingOptions')}
          </div>
        ) : null}
      </selectComponents.MenuList>
    </div>
  );
}

function toMultiCountyValue(
  counties: string[],
  options: OptionTypeGlobal[]
): OptionTypeGlobal[] {
  return counties
    .map((county) => options.find((opt) => opt.value === county))
    .filter((opt): opt is OptionTypeGlobal => Boolean(opt));
}

type CountyMultiSelectFieldProps = {
  kind?: 'county' | 'city';
  stateKey: string;
  countyOptions: OptionTypeGlobal[];
  selectedCountyValues: string[];
  onSelectedCountiesChange: (counties: string[]) => void;
  menuIsOpen: boolean;
  onMenuOpen: () => void;
  onMenuClose: () => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  portalRootId?: string;
  showLabel?: boolean;
  parentClassName?: string;
  compact?: boolean;
  autoFocus?: boolean;
  filterOption?: (option: OptionTypeGlobal, inputValue: string) => boolean;
  noOptionsMessage?: string;
  /** When true, menu list does not filter options locally (server-driven search). */
  serverSideSearch?: boolean;
  onMenuScrollToBottom?: () => void;
  isLoadingMore?: boolean;
  isLoading?: boolean;
};

export function CountyMultiSelectField({
  kind = 'county',
  stateKey,
  countyOptions,
  selectedCountyValues,
  onSelectedCountiesChange,
  menuIsOpen,
  onMenuOpen,
  onMenuClose,
  searchInput,
  onSearchInputChange,
  portalRootId,
  showLabel = true,
  parentClassName = '',
  compact = false,
  autoFocus = false,
  filterOption,
  noOptionsMessage,
  serverSideSearch = false,
  onMenuScrollToBottom,
  isLoadingMore = false,
  isLoading = false
}: CountyMultiSelectFieldProps) {
  const { t } = useTranslation('common');
  const isCity = kind === 'city';

  return (
    <Select
      key={stateKey}
      label={
        showLabel
          ? isCity
            ? t('location.city')
            : t('location.county')
          : undefined
      }
      placeholder={
        selectedCountyValues.length > 0
          ? isCity
            ? t('location.citiesSelected', {
                count: selectedCountyValues.length
              })
            : t('location.countiesSelected', {
                count: selectedCountyValues.length
              })
          : isCity
            ? t('location.selectCity')
            : t('location.selectCounty')
      }
      options={countyOptions}
      value={toMultiCountyValue(selectedCountyValues, countyOptions)}
      onChange={(val) => {
        onSelectedCountiesChange(
          (val as MultiValue<OptionTypeGlobal>).map((opt) => opt.value)
        );
      }}
      isMenuIsOpen={menuIsOpen}
      onMenuOpen={onMenuOpen}
      onMenuClose={onMenuClose}
      onInputChange={(nextValue, meta) => {
        if (meta.action === 'input-change') {
          onSearchInputChange(nextValue);
        }
        return nextValue;
      }}
      inputValue={searchInput}
      filterOption={filterOption}
      noOptionsMessage={() => noOptionsMessage ?? ''}
      onMenuScrollToBottom={onMenuScrollToBottom}
      serverSideSearch={serverSideSearch}
      isLoadingMore={isLoadingMore}
      isLoading={isLoading}
      isSearchable
      isMulti
      hideSelectedOptions={false}
      closeMenuOnSelect={false}
      controlShouldRenderValue={false}
      backspaceRemovesValue={false}
      blurInputOnSelect={false}
      portalRootId={portalRootId}
      locationSelectAllLabel={
        isCity ? t('location.selectAllCities') : t('location.selectAllCounties')
      }
      locationNoMatchingLabel={
        isCity
          ? t('location.noMatchingCities')
          : t('location.noMatchingCounties')
      }
      classNamePrefix={isCity ? 'citySelectRG' : 'countySelectRG'}
      className={clsx(
        isCity ? 'city-select-field' : 'county-select-field',
        compact && (isCity ? 'city-select-compact' : 'county-select-compact')
      )}
      autoFocus={autoFocus}
      openMenuOnFocus
      StylesConfig={
        compact ? countyMultiSelectCompactStyles : countyMultiSelectStyles
      }
      parentClassName={parentClassName}
      components={{
        MenuList: CountyMenuList
      }}
    />
  );
}

type StateCountyMultiFieldsProps<T extends FieldValues> = {
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  name: Path<T>;
  error?: string;
  stateRequired?: boolean;
  countyRequired?: boolean;
  portalRootId?: string;
};

function upsertStateCounties(
  entries: UserStateCountyEntry[],
  state: string,
  counties: string[],
  hasCountyList: boolean
): UserStateCountyEntry[] {
  const normalizedState = state.trim();
  if (!normalizedState) return entries;

  const uniqueCounties = Array.from(new Set(counties.filter(Boolean)));

  if (hasCountyList && uniqueCounties.length === 0) {
    return entries;
  }

  const existingIndex = entries.findIndex(
    (entry) => entry.state.toLowerCase() === normalizedState.toLowerCase()
  );

  if (existingIndex >= 0) {
    return entries.map((entry) =>
      entry.state.toLowerCase() === normalizedState.toLowerCase()
        ? {
            ...entry,
            counties: uniqueCounties,
            countyRequired: hasCountyList
          }
        : entry
    );
  }

  return [
    ...entries,
    {
      state: normalizedState,
      counties: uniqueCounties,
      countyRequired: hasCountyList
    }
  ];
}

export function StateCountyMultiFields<T extends FieldValues>({
  control,
  setValue,
  name,
  error,
  stateRequired = false,
  countyRequired = false,
  portalRootId
}: StateCountyMultiFieldsProps<T>) {
  const { t } = useTranslation('common');
  const rawStateCounties = useWatch({ control, name }) as
    | UserStateCountyEntry[]
    | undefined;
  const stateCountiesKey = JSON.stringify(rawStateCounties ?? []);
  const entries = useMemo(
    () =>
      normalizeUserStateCounties(
        JSON.parse(stateCountiesKey) as UserStateCountyEntry[]
      ),
    [stateCountiesKey]
  );

  const [draftState, setDraftState] = useState('');
  const [draftCounties, setDraftCounties] = useState<string[]>([]);
  const [editingState, setEditingState] = useState<string | null>(null);
  const [countySearchInput, setCountySearchInput] = useState('');
  const [stateSelectResetKey, setStateSelectResetKey] = useState(0);
  const [countyMenuIsOpen, setCountyMenuIsOpen] = useState(false);
  const openingCountyMenuRef = useRef(false);
  const [inlineCountySelectKey, setInlineCountySelectKey] = useState(0);

  const { data: countries = [] } = useLocationCountries();
  const usCountryId = useMemo(
    () => countries.find((country) => country.code === 'US')?.id,
    [countries]
  );
  const { data: states = [], isLoading: statesLoading } =
    useLocationStates(usCountryId);
  const stateOptions = useMemo(() => toLocationSelectOptions(states), [states]);
  const draftStateMatch = findStateOptionByName(states, draftState);
  const { data: draftCountyRows = [], isLoading: draftCountiesLoading } =
    useLocationCounties(draftStateMatch?.id);
  const draftCountyOptions = useMemo(
    () => toLocationSelectOptions(draftCountyRows),
    [draftCountyRows]
  );
  const draftStateHasCounties =
    Boolean(draftStateMatch?.id) &&
    !draftCountiesLoading &&
    draftCountyOptions.length > 0;

  const selectableDraftCounties = useMemo(
    () =>
      draftCounties.filter((county) =>
        draftCountyOptions.some((option) => option.value === county)
      ),
    [draftCounties, draftCountyOptions]
  );

  const scheduleOpenCountyMenu = () => {
    openingCountyMenuRef.current = true;
    setCountyMenuIsOpen(false);
    window.setTimeout(() => {
      setCountyMenuIsOpen(true);
      window.setTimeout(() => {
        openingCountyMenuRef.current = false;
      }, 200);
    }, 50);
  };

  const handleCountyMenuClose = () => {
    if (openingCountyMenuRef.current) return;
    setCountyMenuIsOpen(false);
    setCountySearchInput('');
  };

  const resetDraft = () => {
    setDraftState('');
    setDraftCounties([]);
    setEditingState(null);
    setCountySearchInput('');
    setCountyMenuIsOpen(false);
    openingCountyMenuRef.current = false;
    setStateSelectResetKey((key) => key + 1);
  };

  const startEditingState = (state: string) => {
    const entry = entries.find(
      (item) => item.state.toLowerCase() === state.toLowerCase()
    );
    if (!entry) return;
    setEditingState(entry.state);
    setDraftState(entry.state);
    setDraftCounties(entry.counties);
    setCountySearchInput('');
    setCountyMenuIsOpen(false);
    setInlineCountySelectKey((key) => key + 1);
  };

  useEffect(() => {
    if (!editingState || !draftState) return;
    if (!draftStateHasCounties) return;
    scheduleOpenCountyMenu();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once per edit session key
  }, [editingState, inlineCountySelectKey, draftStateHasCounties]);

  const applyDraftStateSelection = (nextState: string) => {
    const match = findStateOptionByName(states, nextState);
    const normalizedState = match?.name ?? nextState.trim();
    setDraftState(normalizedState);
    setCountySearchInput('');
    const existing = entries.find(
      (item) => item.state.toLowerCase() === normalizedState.toLowerCase()
    );
    if (existing) {
      setEditingState(existing.state);
      setDraftCounties(existing.counties);
      setCountyMenuIsOpen(false);
      setInlineCountySelectKey((key) => key + 1);
      return;
    }
    setEditingState(null);
    setDraftCounties([]);
  };

  const syncEntries = (next: UserStateCountyEntry[]) => {
    setValue(name, normalizeUserStateCounties(next) as never, {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true
    });
  };

  useEffect(() => {
    if (!states.length || entries.length === 0) return;
    if (!entries.some((entry) => entry.countyRequired === undefined)) return;

    let cancelled = false;
    void (async () => {
      const enriched = await Promise.all(
        entries.map(async (entry) => {
          if (entry.countyRequired !== undefined) return entry;
          const match = findStateOptionByName(states, entry.state);
          if (!match?.id) {
            return { ...entry, countyRequired: false };
          }
          try {
            const envelope = await locationsRepository.getCounties(match.id);
            const rows = envelope?.data ?? envelope;
            const list = Array.isArray(rows) ? rows : [];
            return { ...entry, countyRequired: list.length > 0 };
          } catch {
            return { ...entry, countyRequired: false };
          }
        })
      );
      if (cancelled) return;
      const changed = enriched.some(
        (entry, index) =>
          entry.countyRequired !== entries[index]?.countyRequired
      );
      if (changed) {
        syncEntries(enriched);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- enrich once per entry set
  }, [entries, states]);

  const handleSaveCoverage = () => {
    const counties = selectableDraftCounties.filter(Boolean);
    if (!draftState) return;
    if (draftStateHasCounties && counties.length === 0) return;
    syncEntries(
      upsertStateCounties(entries, draftState, counties, draftStateHasCounties)
    );
    resetDraft();
  };

  const removeCounty = (state: string, county: string) => {
    const next = entries
      .map((entry) =>
        entry.state.toLowerCase() === state.toLowerCase()
          ? {
              ...entry,
              counties: entry.counties.filter((c) => c !== county)
            }
          : entry
      )
      .filter((entry) => entry.counties.length > 0);
    syncEntries(next);
  };

  const removeState = (state: string) => {
    syncEntries(
      entries.filter(
        (entry) => entry.state.toLowerCase() !== state.toLowerCase()
      )
    );
  };

  const canSave =
    Boolean(draftState) &&
    (selectableDraftCounties.length > 0 || !draftStateHasCounties);

  const isEditing = Boolean(editingState);

  return (
    <div className="flex w-full flex-col gap-4 rounded-xl border border-border/80 bg-muted/15 p-4 md:p-5">
      <div>
        <h4 className="text-base font-semibold text-foreground">
          {t('location.stateCountySelections')}
          {stateRequired || countyRequired ? (
            <span className="text-red-500 font-medium"> *</span>
          ) : null}
        </h4>
      </div>

      {!isEditing ? (
        <div
          className={
            draftStateHasCounties
              ? 'grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end'
              : 'grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end'
          }
        >
          <Select
            key={`state-select-${stateSelectResetKey}`}
            label={t('location.state')}
            placeholder={t('location.selectState')}
            options={stateOptions as OptionTypeGlobal[]}
            value={
              draftState
                ? (stateOptions.find(
                    (opt) =>
                      opt.value.toLowerCase() === draftState.toLowerCase()
                  ) as OptionTypeGlobal)
                : null
            }
            onChange={(val) => {
              const nextState =
                (val as SingleValue<OptionTypeGlobal>)?.value ?? '';
              applyDraftStateSelection(nextState);
            }}
            isSearchable
            isLoading={statesLoading}
            portalRootId={portalRootId}
          />

          {draftStateHasCounties ? (
            <CountyMultiSelectField
              stateKey={draftState || 'no-draft-state'}
              countyOptions={draftCountyOptions}
              selectedCountyValues={selectableDraftCounties}
              onSelectedCountiesChange={setDraftCounties}
              menuIsOpen={countyMenuIsOpen}
              onMenuOpen={() => {
                setCountyMenuIsOpen(true);
                setCountySearchInput('');
              }}
              onMenuClose={handleCountyMenuClose}
              searchInput={countySearchInput}
              onSearchInputChange={setCountySearchInput}
              portalRootId={portalRootId}
            />
          ) : null}

          <Button
            type="button"
            variant="filled"
            title={t('location.addCoverage')}
            onClick={handleSaveCoverage}
            isDisabled={!canSave}
            className="rounded-lg px-6 font-semibold md:mb-0.5 md:min-h-[50px] md:self-end"
            parentClassName="md:self-end"
          />
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-red-500" role="alert">
          {error}
        </p>
      ) : null}

      {entries.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {/* <p className="text-sm font-medium text-muted-foreground">
            {t('location.addedCoverageAreas')}
          </p> */}
          <div className="flex flex-col gap-2.5">
            {entries.map((entry) => {
              const visibleCounties = entry.counties.slice(
                0,
                VISIBLE_COUNTY_CHIP_LIMIT
              );
              const hiddenCounties = entry.counties.slice(
                VISIBLE_COUNTY_CHIP_LIMIT
              );

              const isRowEditing =
                editingState?.toLowerCase() === entry.state.toLowerCase();

              return (
                <div
                  key={entry.state}
                  className={clsx(
                    'flex min-h-[42px] items-center gap-3 rounded-lg border bg-background px-3 py-2 shadow-sm',
                    isRowEditing
                      ? 'border-primary/60 ring-1 ring-primary/20'
                      : 'border-border/80'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
                      <span className="shrink-0 text-sm font-semibold text-foreground">
                        {entry.state}
                      </span>
                      {isRowEditing && draftStateHasCounties ? (
                        <>
                          <span
                            className="text-muted-foreground"
                            aria-hidden="true"
                          >
                            •
                          </span>
                          <CountyMultiSelectField
                            stateKey={`inline-edit-${entry.state}-${inlineCountySelectKey}`}
                            countyOptions={draftCountyOptions}
                            selectedCountyValues={selectableDraftCounties}
                            onSelectedCountiesChange={setDraftCounties}
                            menuIsOpen={countyMenuIsOpen}
                            onMenuOpen={() => {
                              setCountyMenuIsOpen(true);
                              setCountySearchInput('');
                            }}
                            onMenuClose={handleCountyMenuClose}
                            searchInput={countySearchInput}
                            onSearchInputChange={setCountySearchInput}
                            portalRootId={portalRootId}
                            showLabel={false}
                            compact
                            autoFocus
                            parentClassName="min-w-[200px] max-w-[min(100%,420px)] flex-1 basis-[280px]"
                          />
                        </>
                      ) : entry.counties.length > 0 ? (
                        <>
                          <span
                            className="text-muted-foreground"
                            aria-hidden="true"
                          >
                            •
                          </span>
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                            {visibleCounties.map((county) => (
                              <span
                                key={`${entry.state}-${county}`}
                                className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted/60 py-0.5 pl-2 pr-1 text-xs text-foreground"
                              >
                                <span className="truncate">{county}</span>
                                <button
                                  type="button"
                                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                  aria-label={t('location.removeCounty', {
                                    county,
                                    state: entry.state
                                  })}
                                  onClick={() =>
                                    removeCounty(entry.state, county)
                                  }
                                >
                                  <Icon name="close" className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                            {hiddenCounties.length > 0 ? (
                              <Tooltip
                                placement="top"
                                zIndex={10050}
                                allowInModal
                                content={
                                  <div className="flex max-w-xs flex-col gap-1.5 py-0.5">
                                    {hiddenCounties.map((county) => (
                                      <span
                                        key={county}
                                        className="text-xs text-white"
                                      >
                                        {county}
                                      </span>
                                    ))}
                                  </div>
                                }
                              >
                                <span className="inline-block cursor-default rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                                  {t('moreCount', {
                                    count: hiddenCounties.length
                                  })}
                                </span>
                              </Tooltip>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {isRowEditing ? (
                      <>
                        <button
                          type="button"
                          className="rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label={t('location.cancelEditCoverage')}
                          onClick={resetDraft}
                        >
                          {t('buttons.cancel')}
                        </button>
                        <button
                          type="button"
                          className="rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                          onClick={handleSaveCoverage}
                          disabled={!canSave}
                        >
                          {t('location.saveCoverage')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="rounded-md px-2 py-1.5 text-xs font-semibold text-primary hover:bg-muted"
                        aria-label={t('location.editStateCounties', {
                          state: entry.state
                        })}
                        onClick={() => startEditingState(entry.state)}
                      >
                        {t('buttons.edit')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label={t('location.removeStateCoverage', {
                        state: entry.state
                      })}
                      onClick={() => {
                        if (
                          editingState?.toLowerCase() ===
                          entry.state.toLowerCase()
                        ) {
                          resetDraft();
                        }
                        removeState(entry.state);
                      }}
                    >
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <Controller name={name} control={control} render={() => <></>} />
    </div>
  );
}
