import { useEffect, useMemo, useRef } from 'react';

import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import {
  Control,
  Controller,
  FieldValues,
  Path,
  UseFormSetValue,
  useWatch
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { SingleValue } from 'react-select';

import {
  findStateOptionByName,
  toLocationSelectOptions,
  useLocationCounties,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import {
  countiesMatch,
  resolveCountyToOptionValue
} from '@/helper/addressLookupUtils';
import { LOCATION_COUNTY_REQUIRED_FIELD } from '@/schema/userSchema';

type StateCountyFieldsProps<T extends FieldValues> = {
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  stateName: Path<T>;
  countyName: Path<T>;
  stateError?: string;
  countyError?: string;
  stateLabel?: string;
  countyLabel?: string;
  stateRequired?: boolean;
  countyRequired?: boolean;
  portalRootId?: string;
  /** Cleared when state changes (e.g. home city field). */
  cityName?: Path<T>;
  /** Syncs BE county availability into yup (see LOCATION_COUNTY_REQUIRED_FIELD). */
  syncLocationCountyRequired?: boolean;
};

export function StateCountyFields<T extends FieldValues>({
  control,
  setValue,
  stateName,
  countyName,
  stateError,
  countyError,
  stateLabel,
  countyLabel,
  stateRequired = false,
  countyRequired = false,
  portalRootId,
  cityName,
  syncLocationCountyRequired = false
}: StateCountyFieldsProps<T>) {
  const { t } = useTranslation('common');
  const resolvedStateLabel = stateLabel ?? t('location.state');
  const resolvedCountyLabel = countyLabel ?? t('location.county');
  const selectedState = useWatch({ control, name: stateName }) as string;
  const selectedCounty = useWatch({ control, name: countyName }) as string;
  const previousStateRef = useRef<string | undefined>(undefined);

  const { data: countries = [] } = useLocationCountries();
  const usCountryId = useMemo(
    () => countries.find((country) => country.code === 'US')?.id,
    [countries]
  );
  const { data: states = [], isLoading: statesLoading } =
    useLocationStates(usCountryId);
  const matchedState = findStateOptionByName(states, selectedState);
  const { data: countyRows = [], isLoading: countiesLoading } =
    useLocationCounties(matchedState?.id);

  const stateOptions = useMemo(() => toLocationSelectOptions(states), [states]);
  const countyOptions = useMemo(
    () => toLocationSelectOptions(countyRows),
    [countyRows]
  );
  const stateHasCounties = countyOptions.length > 0;
  const countyEnabled = Boolean(matchedState?.id) && stateHasCounties;

  useEffect(() => {
    const previousState = previousStateRef.current;
    const stateChanged =
      previousState !== undefined &&
      previousState !== selectedState &&
      previousState !== '';
    previousStateRef.current = selectedState;

    // Wait until counties are loaded — otherwise countyOptions is empty and we
    // would wipe a county that ZIP / Google lookup just set.
    if (!stateChanged || countiesLoading) {
      return;
    }

    if (!selectedCounty?.trim()) {
      return;
    }

    if (countyOptions.length === 0) {
      return;
    }

    const isCountyValidForNewState = countyOptions.some((opt) =>
      countiesMatch(opt.value, selectedCounty)
    );
    if (!isCountyValidForNewState) {
      setValue(countyName, '' as never, { shouldDirty: true });
    }
  }, [
    selectedState,
    selectedCounty,
    countyName,
    setValue,
    countyOptions,
    countiesLoading
  ]);

  useEffect(() => {
    if (selectedState && !stateHasCounties && !countiesLoading) {
      setValue(countyName, '' as never, { shouldDirty: true });
    }
  }, [selectedState, stateHasCounties, countiesLoading, countyName, setValue]);

  useEffect(() => {
    if (!syncLocationCountyRequired) return;
    const countyRequiredFromApi =
      Boolean(matchedState?.id) && stateHasCounties && !countiesLoading;
    setValue(
      LOCATION_COUNTY_REQUIRED_FIELD as Path<T>,
      countyRequiredFromApi as never,
      { shouldValidate: true }
    );
  }, [
    syncLocationCountyRequired,
    matchedState?.id,
    stateHasCounties,
    countiesLoading,
    setValue
  ]);

  useEffect(() => {
    if (
      !selectedCounty?.trim() ||
      countyOptions.length === 0 ||
      countiesLoading
    ) {
      return;
    }
    const canonical = resolveCountyToOptionValue(
      countyOptions.map((opt) => String(opt.value)),
      selectedCounty
    );
    if (canonical && canonical !== selectedCounty) {
      setValue(countyName, canonical as never, {
        shouldDirty: true,
        shouldValidate: true
      });
    }
  }, [selectedCounty, countyOptions, countiesLoading, countyName, setValue]);

  const resolveCountyValue = (
    county: string | undefined
  ): OptionTypeGlobal | null => {
    if (!county?.trim()) return null;
    if (countyOptions.length === 0) {
      return { label: county, value: county };
    }
    const canonical = resolveCountyToOptionValue(
      countyOptions.map((opt) => String(opt.value)),
      county
    );
    const match = countyOptions.find((opt) => opt.value === canonical);
    if (match) return match;
    return { label: canonical, value: canonical };
  };

  const resolveStateValue = (
    state: string | undefined
  ): OptionTypeGlobal | null => {
    if (!state?.trim()) return null;
    const match = findStateOptionByName(states, state);
    if (!match) {
      return { label: state, value: state };
    }
    return { label: match.name, value: match.name };
  };

  return (
    <>
      <Controller
        name={stateName}
        control={control}
        render={({ field }) => (
          <Select
            label={resolvedStateLabel}
            isRequired={stateRequired}
            placeholder={t('location.selectState')}
            options={stateOptions as OptionTypeGlobal[]}
            value={resolveStateValue(field.value)}
            onChange={(val) => {
              const match = findStateOptionByName(
                states,
                (val as SingleValue<OptionTypeGlobal>)?.value ?? ''
              );
              const nextState = match?.name ?? '';
              setValue(stateName, nextState as never, {
                shouldDirty: true,
                shouldValidate: true
              });
              setValue(countyName, '' as never, {
                shouldDirty: true,
                shouldValidate: true
              });
              if (cityName) {
                setValue(cityName, '' as never, {
                  shouldDirty: true,
                  shouldValidate: true
                });
              }
            }}
            onBlur={field.onBlur}
            error={stateError}
            isSearchable
            isClearable
            isLoading={statesLoading}
            portalRootId={portalRootId}
          />
        )}
      />
      <Controller
        name={countyName}
        control={control}
        render={({ field }) => (
          <Select
            key={matchedState?.id || 'no-state'}
            label={resolvedCountyLabel}
            isRequired={countyRequired && stateHasCounties}
            placeholder={
              !matchedState?.id
                ? t('location.selectStateFirst')
                : countiesLoading
                  ? t('location.loadingOptions')
                  : t('location.selectCounty')
            }
            options={countyOptions as OptionTypeGlobal[]}
            value={resolveCountyValue(field.value)}
            onChange={(val) => {
              const nextCounty =
                (val as SingleValue<OptionTypeGlobal>)?.value ?? '';
              setValue(countyName, nextCounty as never, {
                shouldDirty: true,
                shouldValidate: true
              });
            }}
            onBlur={field.onBlur}
            error={countyError}
            isSearchable
            isClearable
            isLoading={countiesLoading}
            isDisabled={!countyEnabled}
            portalRootId={portalRootId}
          />
        )}
      />
    </>
  );
}
