import { useEffect, useMemo, useRef, useState } from 'react';

import { useDebounce } from '@hooks/useDebounce';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';
import { SingleValue } from 'react-select';

import {
  toLocationSelectOptions,
  useInferLocationState,
  useLocationCitiesInfinite,
  useLocationCounties,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import { CountyMultiSelectField } from '@/components/StateCountyMultiFields';

import {
  filterValuesToStateOptions,
  mergeSelectedLocationOptions
} from './blackoutCityOptions';

const isEmptyLocationKey = (key: string) => key === '|' || key === '\0|\0';

type BlackoutLocationFieldsProps = {
  counties: string[];
  cities: string[];
  onCountiesChange: (counties: string[]) => void;
  onCitiesChange: (cities: string[]) => void;
  portalRootId?: string;
};

export default function BlackoutLocationFields({
  counties,
  cities,
  onCountiesChange,
  onCitiesChange,
  portalRootId = 'body'
}: BlackoutLocationFieldsProps) {
  const { t } = useTranslation('common');
  const { t: tBlackout } = useTranslation('blackoutTimes');
  const locationKey = `${counties.join('\0')}|${cities.join('\0')}`;
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(
    null
  );
  const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
  const [selectedStateName, setSelectedStateName] = useState('');
  const [countySearchInput, setCountySearchInput] = useState('');
  const [citySearchInput, setCitySearchInput] = useState('');
  const [countyMenuIsOpen, setCountyMenuIsOpen] = useState(false);
  const [cityMenuIsOpen, setCityMenuIsOpen] = useState(false);
  const skipInferRef = useRef(false);
  const pendingStateFilterRef = useRef(false);
  const prevLocationKeyRef = useRef(locationKey);

  const { data: countries = [], isLoading: countriesLoading } =
    useLocationCountries();
  const { data: states = [], isLoading: statesLoading } = useLocationStates(
    selectedCountryId ?? undefined
  );
  const { data: countyRows = [], isLoading: countiesLoading } =
    useLocationCounties(selectedStateId ?? undefined);

  const debouncedCitySearch = useDebounce(citySearchInput.trim(), 300);
  const {
    data: cityPages,
    isLoading: citiesLoading,
    isFetchingNextPage: citiesFetchingMore,
    fetchNextPage,
    hasNextPage
  } = useLocationCitiesInfinite(
    selectedStateId ?? undefined,
    debouncedCitySearch || undefined,
    cities,
    Boolean(selectedStateId)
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

  const { data: inferredState } = useInferLocationState(
    counties,
    cities,
    !selectedStateId && (counties.length > 0 || cities.length > 0)
  );

  useEffect(() => {
    if (countries.length === 0 || selectedCountryId) return;
    const us =
      countries.find((country) => country.code === 'US') ?? countries[0];
    if (us) setSelectedCountryId(us.id);
  }, [countries, selectedCountryId]);

  const countryOptions = useMemo(
    () =>
      countries.map((country) => ({
        label: country.name,
        value: country.id
      })),
    [countries]
  );

  const stateOptions = useMemo(
    () =>
      states.map((state) => ({
        label: state.name,
        value: state.id
      })),
    [states]
  );

  const countyOptions = useMemo(() => {
    const fromApi = toLocationSelectOptions(countyRows);
    return mergeSelectedLocationOptions(fromApi, counties);
  }, [countyRows, counties]);

  const cityOptions = useMemo(() => {
    const fromApi = toLocationSelectOptions(cityRows);
    return mergeSelectedLocationOptions(fromApi, cities);
  }, [cityRows, cities]);

  const stateHasCounties = countyOptions.length > 0;
  const stateHasCities = Boolean(selectedStateId);
  const locationPickersEnabled = Boolean(selectedStateId);

  useEffect(() => {
    const hadLocationSelections = !isEmptyLocationKey(
      prevLocationKeyRef.current
    );
    const hasLocationSelections = counties.length > 0 || cities.length > 0;
    prevLocationKeyRef.current = locationKey;

    if (skipInferRef.current) {
      skipInferRef.current = false;
      return;
    }

    if (!hasLocationSelections) {
      if (hadLocationSelections) {
        setSelectedStateId(null);
        setSelectedStateName('');
      }
      return;
    }

    if (selectedStateId && selectedStateName) {
      const countySet = new Set(countyOptions.map((entry) => entry.value));
      const citySet = new Set(cityOptions.map((entry) => entry.value));
      if (
        counties.some((county) => countySet.has(county)) ||
        cities.some((city) => citySet.has(city))
      ) {
        return;
      }
    }

    if (inferredState) {
      setSelectedStateId(inferredState.id);
      setSelectedStateName(inferredState.name);
      if (
        inferredState.countryId &&
        inferredState.countryId !== selectedCountryId
      ) {
        setSelectedCountryId(inferredState.countryId);
      }
    }
  }, [
    locationKey,
    inferredState,
    countyOptions,
    cityOptions,
    selectedStateId,
    selectedStateName,
    selectedCountryId,
    counties,
    cities
  ]);

  useEffect(() => {
    if (!pendingStateFilterRef.current || !selectedStateId) return;
    if (countiesLoading || citiesLoading) return;
    pendingStateFilterRef.current = false;
    onCountiesChange(filterValuesToStateOptions(counties, countyOptions));
    onCitiesChange(filterValuesToStateOptions(cities, cityOptions));
  }, [
    selectedStateId,
    countyOptions,
    cityOptions,
    countiesLoading,
    citiesLoading,
    counties,
    cities,
    onCountiesChange,
    onCitiesChange
  ]);

  const applyCountryChange = (nextCountryId: string | null) => {
    setSelectedCountryId(nextCountryId);
    setSelectedStateId(null);
    setSelectedStateName('');
    skipInferRef.current = true;
    onCountiesChange([]);
    onCitiesChange([]);
  };

  const applyStateChange = (nextStateId: string | null, nextStateName = '') => {
    setCountySearchInput('');
    setCitySearchInput('');
    setCountyMenuIsOpen(false);
    setCityMenuIsOpen(false);
    setSelectedStateId(nextStateId);
    setSelectedStateName(nextStateName);

    if (!nextStateId) {
      skipInferRef.current = true;
      pendingStateFilterRef.current = false;
      onCountiesChange([]);
      onCitiesChange([]);
      return;
    }

    skipInferRef.current = true;
    pendingStateFilterRef.current = true;
  };

  const selectedStateOption = useMemo(() => {
    if (!selectedStateId) return null;
    const match = stateOptions.find((opt) => opt.value === selectedStateId);
    if (match) return match as OptionTypeGlobal;
    if (!selectedStateName) return null;
    return {
      label: selectedStateName,
      value: selectedStateId
    } as OptionTypeGlobal;
  }, [selectedStateId, selectedStateName, stateOptions]);

  const locationLoading =
    countriesLoading ||
    statesLoading ||
    (locationPickersEnabled && (countiesLoading || citiesLoading));

  return (
    <div className="flex flex-col gap-3">
      <Select
        label={t('location.country')}
        placeholder={t('location.selectCountry')}
        options={countryOptions as unknown as OptionTypeGlobal[]}
        value={
          selectedCountryId
            ? (countryOptions.find(
                (opt) => opt.value === selectedCountryId
              ) as OptionTypeGlobal)
            : null
        }
        onChange={(val) => {
          const next = (val as SingleValue<OptionTypeGlobal>)?.value;
          applyCountryChange(next ?? null);
        }}
        isSearchable
        isClearable={false}
        isLoading={countriesLoading}
        portalRootId={portalRootId}
      />

      <Select
        label={t('location.state')}
        placeholder={t('location.selectState')}
        options={stateOptions as unknown as OptionTypeGlobal[]}
        value={selectedStateOption}
        onChange={(val) => {
          const option = val as SingleValue<OptionTypeGlobal>;
          if (!option?.value) {
            applyStateChange(null);
            return;
          }
          const match = states.find((state) => state.id === option.value);
          applyStateChange(
            match?.id ?? null,
            match?.name ?? option.label ?? ''
          );
        }}
        isSearchable
        isClearable
        isLoading={statesLoading}
        isDisabled={!selectedCountryId}
        portalRootId={portalRootId}
      />

      {!locationPickersEnabled ? (
        <p className="text-xs text-muted-foreground leading-4">
          {t('location.selectStateFirst')}
        </p>
      ) : null}

      {locationLoading ? (
        <p className="text-xs text-muted-foreground leading-4">
          {t('location.loadingOptions')}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CountyMultiSelectField
          kind="county"
          stateKey={`${selectedStateId || 'no-state'}-county`}
          countyOptions={countyOptions}
          selectedCountyValues={counties}
          onSelectedCountiesChange={onCountiesChange}
          menuIsOpen={countyMenuIsOpen}
          onMenuOpen={() => {
            setCountyMenuIsOpen(true);
            setCountySearchInput('');
          }}
          onMenuClose={() => {
            setCountyMenuIsOpen(false);
            setCountySearchInput('');
          }}
          searchInput={countySearchInput}
          onSearchInputChange={setCountySearchInput}
          portalRootId={portalRootId}
          showLabel
          parentClassName={
            !locationPickersEnabled || !stateHasCounties
              ? 'pointer-events-none opacity-60'
              : ''
          }
        />

        <CountyMultiSelectField
          kind="city"
          stateKey={`${selectedStateId || 'no-state'}-city`}
          countyOptions={cityOptions}
          selectedCountyValues={cities}
          onSelectedCountiesChange={onCitiesChange}
          menuIsOpen={cityMenuIsOpen}
          onMenuOpen={() => {
            setCityMenuIsOpen(true);
            setCitySearchInput('');
          }}
          onMenuClose={() => {
            setCityMenuIsOpen(false);
            setCitySearchInput('');
          }}
          searchInput={citySearchInput}
          onSearchInputChange={setCitySearchInput}
          portalRootId={portalRootId}
          showLabel
          serverSideSearch
          filterOption={() => true}
          isLoading={citiesLoading}
          isLoadingMore={citiesFetchingMore}
          onMenuScrollToBottom={() => {
            if (hasNextPage && !citiesFetchingMore) {
              void fetchNextPage();
            }
          }}
          noOptionsMessage={
            citiesLoading
              ? t('location.loadingOptions')
              : t('location.noMatchingCities')
          }
          parentClassName={
            !locationPickersEnabled || !stateHasCities
              ? 'pointer-events-none opacity-60'
              : ''
          }
        />
      </div>

      <p className="text-xs text-muted-foreground leading-4">
        {tBlackout('form.countiesHint')}
      </p>
      <p className="text-xs text-muted-foreground leading-4">
        {tBlackout('form.citiesHint')}
      </p>
    </div>
  );
}
