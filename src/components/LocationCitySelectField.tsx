import { useMemo, useState } from 'react';

import { useDebounce } from '@hooks/useDebounce';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';
import { SingleValue } from 'react-select';

import {
  toLocationSelectOptions,
  useLocationCitiesInfinite
} from '@/api/locations';

type LocationCitySelectFieldProps = {
  stateId?: string;
  value: string;
  onChange: (city: string) => void;
  onBlur?: () => void;
  error?: string;
  label?: string;
  isRequired?: boolean;
  portalRootId?: string;
  isDisabled?: boolean;
};

export function LocationCitySelectField({
  stateId,
  value,
  onChange,
  onBlur,
  error,
  label,
  isRequired = false,
  portalRootId,
  isDisabled = false
}: LocationCitySelectFieldProps) {
  const { t } = useTranslation('common');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput.trim(), 300);
  const includeNames = value.trim() ? [value.trim()] : [];

  const {
    data: cityPages,
    isLoading,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage
  } = useLocationCitiesInfinite(
    stateId,
    debouncedSearch || undefined,
    includeNames,
    Boolean(stateId) && !isDisabled
  );

  const cityRows = useMemo(() => {
    const seen = new Set<string>();
    const rows = cityPages?.pages.flatMap((page) => page.items) ?? [];
    return rows.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
  }, [cityPages?.pages]);

  const options = useMemo(() => {
    const fromApi = toLocationSelectOptions(cityRows);
    if (value.trim() && !fromApi.some((opt) => opt.value === value)) {
      return [{ label: value, value }, ...fromApi].sort((a, b) =>
        a.label.localeCompare(b.label)
      );
    }
    return fromApi;
  }, [cityRows, value]);

  const selectedOption =
    options.find((opt) => opt.value === value) ??
    (value.trim() ? { label: value, value } : null);

  return (
    <Select
      label={label ?? t('location.city')}
      isRequired={isRequired}
      placeholder={
        !stateId
          ? t('location.selectStateFirst')
          : isLoading
            ? t('location.loadingOptions')
            : t('location.selectCity')
      }
      options={options as OptionTypeGlobal[]}
      value={selectedOption as OptionTypeGlobal | null}
      onChange={(val) => {
        const next = (val as SingleValue<OptionTypeGlobal>)?.value ?? '';
        setSearchInput('');
        onChange(next);
      }}
      onBlur={onBlur}
      onMenuClose={() => setSearchInput('')}
      onInputChange={(nextValue, meta) => {
        if (meta.action === 'input-change') {
          setSearchInput(nextValue);
          return nextValue;
        }
        if (meta.action === 'set-value' || meta.action === 'menu-close') {
          setSearchInput('');
        }
        return '';
      }}
      inputValue={searchInput}
      blurInputOnSelect
      filterOption={() => true}
      onMenuScrollToBottom={() => {
        if (hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      }}
      error={error}
      isSearchable
      isClearable
      isDisabled={isDisabled || !stateId}
      isLoading={isLoading}
      portalRootId={portalRootId}
      noOptionsMessage={() =>
        isLoading
          ? t('location.loadingOptions')
          : t('location.noMatchingCities')
      }
    />
  );
}
