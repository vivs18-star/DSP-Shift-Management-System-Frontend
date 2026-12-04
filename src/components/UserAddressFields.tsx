import { ChangeEvent, useCallback, useEffect, useRef } from 'react';

import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { useDebounce } from '@hooks/useDebounce';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import {
  Control,
  Controller,
  FieldErrors,
  FieldValues,
  Path,
  UseFormClearErrors,
  UseFormRegister,
  UseFormSetValue,
  useWatch
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  findStateOptionByName,
  resolveStateDisplayName,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import { LocationCitySelectField } from '@/components/LocationCitySelectField';
import { StateCountyFields } from '@/components/StateCountyFields';
import {
  buildStreetAndZipQuery,
  fetchCityStateFromZipCode,
  lookupAddressDetailsByQuery,
  streetGeocodeMatchesUserInput
} from '@/helper/addressLookup';
import { applyAddressDetailsToForm } from '@/helper/applyAddressDetailsToForm';

import type { AddressSuggestion } from '@api/utils/addressSuggestion';

export type UserAddressFieldsProps<T extends FieldValues> = {
  control: Control<T>;
  register: UseFormRegister<T>;
  setValue: UseFormSetValue<T>;
  clearErrors?: UseFormClearErrors<T>;
  errors: FieldErrors<T>;
  addressName?: Path<T>;
  cityName?: Path<T>;
  zipCodeName?: Path<T>;
  stateName?: Path<T>;
  countyName?: Path<T>;
  countryName?: Path<T>;
  portalRootId?: string;
  /**
   * When false, only street/city/zip are shown (e.g. DSP already has
   * multi state/county coverage fields elsewhere on the form).
   */
  includeStateCounty?: boolean;
  /** Shows a country selector (US) and fills it from address lookup when `countryName` is set. */
  includeCountry?: boolean;
  /** When true, county yup rules follow counties returned from the locations API. */
  syncLocationCountyRequired?: boolean;
  addressLabel?: string;
  addressPlaceholder?: string;
  cityLabel?: string;
  cityPlaceholder?: string;
  zipLabel?: string;
  zipPlaceholder?: string;
  countryLabel?: string;
  countryPlaceholder?: string;
};

const COUNTRY_VALUE_US = 'US';

/**
 * Shared address layout: street autocomplete, zip | city, state | county, optional country.
 * Matches Client form lookup: ZIP → city/state, street + ZIP → full details (incl. county).
 */
function UserAddressFieldsInner<T extends FieldValues>({
  control,
  register,
  setValue,
  clearErrors,
  errors,
  addressName = 'address' as Path<T>,
  cityName = 'city' as Path<T>,
  zipCodeName = 'zipCode' as Path<T>,
  stateName = 'state' as Path<T>,
  countyName = 'county' as Path<T>,
  countryName = 'country' as Path<T>,
  portalRootId,
  includeStateCounty = true,
  includeCountry = false,
  syncLocationCountyRequired = false,
  addressLabel,
  addressPlaceholder,
  cityLabel,
  zipLabel,
  zipPlaceholder,
  countryLabel,
  countryPlaceholder
}: UserAddressFieldsProps<T>) {
  const { t } = useTranslation(['common', 'allUsers', 'clients']);

  const streetValue =
    (useWatch({ control, name: addressName }) as string) ?? '';
  const zipValue = (useWatch({ control, name: zipCodeName }) as string) ?? '';
  const selectedState = useWatch({ control, name: stateName }) as string;
  const debouncedStreet = useDebounce(streetValue.trim(), 400);
  const debouncedZip = zipValue.replace(/\D/g, '').slice(0, 5);

  const { data: countries = [] } = useLocationCountries();
  const usCountryId =
    countries.find((country) => country.code === 'US')?.id ?? countries[0]?.id;
  const { data: states = [] } = useLocationStates(usCountryId);
  const matchedState = findStateOptionByName(states, selectedState);

  const resolveState = useCallback(
    (input: string | undefined) => resolveStateDisplayName(states, input),
    [states]
  );

  const lookupRequestId = useRef(0);

  const applyZipOnlyLookup = useCallback(
    async (zip: string) => {
      const place = await fetchCityStateFromZipCode(zip);
      if (!place) return;

      setValue(cityName, place.city as never, {
        shouldValidate: true,
        shouldDirty: true
      });
      setValue(stateName, resolveState(place.state) as never, {
        shouldValidate: true,
        shouldDirty: true
      });
      if (includeStateCounty) {
        setValue(countyName, (place.county?.trim() ?? '') as never, {
          shouldValidate: true
        });
      }
      if (includeCountry) {
        setValue(countryName, COUNTRY_VALUE_US as never, {
          shouldValidate: true
        });
      }
      clearErrors?.([
        cityName,
        stateName,
        zipCodeName,
        ...(includeStateCounty ? [countyName] : [])
      ] as never);
    },
    [
      cityName,
      clearErrors,
      countyName,
      countryName,
      includeCountry,
      includeStateCounty,
      resolveState,
      setValue,
      stateName,
      zipCodeName
    ]
  );

  const applyStreetAndZipLookup = useCallback(
    async (street: string, zip: string) => {
      const query = buildStreetAndZipQuery(street, zip);
      if (!query) return;

      const requestId = ++lookupRequestId.current;
      const cleanZip = zip.replace(/\D/g, '').slice(0, 5);
      const details = await lookupAddressDetailsByQuery(query, cleanZip);
      if (!details || requestId !== lookupRequestId.current) return;
      if (!streetGeocodeMatchesUserInput(street, details)) return;

      applyAddressDetailsToForm(
        details,
        (name, value, options) =>
          setValue(name as Path<T>, value as never, options),
        {
          city: cityName as string,
          state: stateName as string,
          zip: zipCodeName as string,
          ...(includeStateCounty ? { county: countyName as string } : {}),
          ...(includeCountry ? { country: countryName as string } : {})
        },
        resolveState
      );

      if (includeCountry && !details.country) {
        setValue(countryName, COUNTRY_VALUE_US as never, {
          shouldValidate: true
        });
      }

      clearErrors?.([
        addressName,
        cityName,
        stateName,
        zipCodeName,
        ...(includeStateCounty ? [countyName] : []),
        ...(includeCountry ? [countryName] : [])
      ] as never);
    },
    [
      addressName,
      cityName,
      clearErrors,
      countyName,
      countryName,
      includeCountry,
      includeStateCounty,
      resolveState,
      setValue,
      stateName,
      zipCodeName
    ]
  );

  const runAddressLookup = useCallback(
    async (street: string, zip: string) => {
      const cleanZip = zip.replace(/\D/g, '').slice(0, 5);
      if (cleanZip.length !== 5) return;

      const trimmedStreet = street.trim();
      if (trimmedStreet.length >= 3) {
        await applyStreetAndZipLookup(trimmedStreet, cleanZip);
        return;
      }

      await applyZipOnlyLookup(cleanZip);
    },
    [applyStreetAndZipLookup, applyZipOnlyLookup]
  );

  useEffect(() => {
    if (debouncedStreet.length < 3 || debouncedZip.length !== 5) return;
    void runAddressLookup(debouncedStreet, debouncedZip);
  }, [debouncedStreet, debouncedZip, runAddressLookup]);

  const onSelectSuggestion = useCallback(
    async (suggestion: AddressSuggestion) => {
      setValue(
        addressName,
        (suggestion.primary || suggestion.address) as never,
        {
          shouldValidate: true,
          shouldDirty: true
        }
      );

      try {
        const details = await addressAutocompleteRepository.details(
          suggestion.id
        );
        if (!details) return;

        applyAddressDetailsToForm(
          details,
          (name, value, options) =>
            setValue(name as Path<T>, value as never, options),
          {
            address: addressName as string,
            city: cityName as string,
            state: stateName as string,
            zip: zipCodeName as string,
            ...(includeStateCounty ? { county: countyName as string } : {}),
            ...(includeCountry ? { country: countryName as string } : {})
          },
          resolveState
        );

        if (includeCountry && !details.country) {
          setValue(countryName, COUNTRY_VALUE_US as never, {
            shouldValidate: true
          });
        }
      } catch {
        // Manual entry remains available when address details fail.
      }

      clearErrors?.([
        addressName,
        cityName,
        stateName,
        zipCodeName,
        ...(includeStateCounty ? [countyName] : []),
        ...(includeCountry ? [countryName] : [])
      ] as never);
    },
    [
      addressName,
      cityName,
      clearErrors,
      countyName,
      countryName,
      includeCountry,
      includeStateCounty,
      resolveState,
      setValue,
      stateName,
      zipCodeName
    ]
  );

  const fieldError = (name: Path<T>) => {
    const err = errors[name as keyof FieldErrors<T>];
    return (err as { message?: string } | undefined)?.message;
  };

  const onZipChange = (e: ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 5);
    e.target.value = clean;
    setValue(zipCodeName, clean as never, { shouldValidate: true });
    if (clean.length === 5) {
      void runAddressLookup(streetValue, clean);
    }
  };

  const onAddressBlur = () => {
    if (zipValue.replace(/\D/g, '').slice(0, 5).length === 5) {
      void runAddressLookup(streetValue, zipValue);
    }
  };

  const countryOptions: OptionTypeGlobal[] = [
    {
      label: t('clients:country.unitedStates'),
      value: COUNTRY_VALUE_US
    }
  ];

  return (
    <div className="flex flex-col gap-4 w-full sm:col-span-2">
      <AddressAutocompleteInput
        name={addressName as string}
        isRequired
        value={streetValue}
        onChange={(next) =>
          setValue(addressName, next as never, { shouldValidate: true })
        }
        onSelectSuggestion={(suggestion) => {
          void onSelectSuggestion(suggestion);
        }}
        label={addressLabel ?? t('allUsers:addModal.address')}
        placeholder={
          addressPlaceholder ?? t('allUsers:addModal.addressPlaceholder')
        }
        error={fieldError(addressName)}
        onBlur={onAddressBlur}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <InputField
          label={zipLabel ?? t('allUsers:addModal.zipCode')}
          placeholder={
            zipPlaceholder ?? t('allUsers:addModal.zipCodePlaceholder')
          }
          isRequired
          register={register}
          name={zipCodeName}
          type="text"
          error={fieldError(zipCodeName)}
          onChange={onZipChange}
        />
        <Controller
          name={cityName}
          control={control}
          render={({ field }) => (
            <LocationCitySelectField
              key={`city-${matchedState?.id ?? 'no-state'}`}
              stateId={matchedState?.id}
              value={field.value ?? ''}
              onChange={(city) => {
                field.onChange(city);
                setValue(cityName, city as never, {
                  shouldDirty: true,
                  shouldValidate: true
                });
              }}
              onBlur={field.onBlur}
              label={cityLabel ?? t('allUsers:addModal.city')}
              isRequired
              error={fieldError(cityName)}
              portalRootId={portalRootId}
            />
          )}
        />
        {includeStateCounty ? (
          <StateCountyFields
            control={control}
            setValue={setValue}
            stateName={stateName}
            countyName={countyName}
            cityName={cityName}
            stateRequired
            countyRequired
            stateError={fieldError(stateName)}
            countyError={fieldError(countyName)}
            portalRootId={portalRootId}
            syncLocationCountyRequired={syncLocationCountyRequired}
          />
        ) : null}
        {includeCountry ? (
          <Controller
            name={countryName}
            control={control}
            render={({ field }) => (
              <Select
                label={countryLabel ?? t('clients:form.country')}
                placeholder={
                  countryPlaceholder ?? t('clients:form.countryPlaceholder')
                }
                isRequired
                options={countryOptions}
                value={
                  countryOptions.find((o) => o.value === field.value) ??
                  countryOptions[0]
                }
                onChange={(val) => {
                  const v = (val as OptionTypeGlobal | null)?.value;
                  field.onChange(v ?? COUNTRY_VALUE_US);
                  setValue(countryName, (v ?? COUNTRY_VALUE_US) as never, {
                    shouldValidate: true
                  });
                }}
                error={fieldError(countryName)}
                portalRootId={portalRootId}
              />
            )}
          />
        ) : null}
      </div>
    </div>
  );
}

export const UserAddressFields = UserAddressFieldsInner;
export default UserAddressFieldsInner;
