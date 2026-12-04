import { useCallback } from 'react';

import {
  FieldValues,
  Path,
  UseFormClearErrors,
  UseFormSetError
} from 'react-hook-form';

import {
  resolveStateDisplayName,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import {
  ADDRESS_ZIP_CITY_STATE_MESSAGES,
  validateAddressZipCityState,
  type AddressZipCityStateInput
} from '@/helper/addressLookup';

export function useUsStateNameResolver() {
  const { data: countries = [] } = useLocationCountries();
  const usCountryId =
    countries.find((country) => country.code === 'US')?.id ?? countries[0]?.id;
  const { data: states = [] } = useLocationStates(usCountryId);
  return useCallback(
    (input: string | undefined) => resolveStateDisplayName(states, input),
    [states]
  );
}

export type SubmitAddressZipValidationOptions<T extends FieldValues> = {
  input: AddressZipCityStateInput;
  resolveStateName: (value: string | undefined) => string;
  setError: UseFormSetError<T>;
  clearErrors: UseFormClearErrors<T>;
  zipField: Path<T>;
  cityField: Path<T>;
  stateField: Path<T>;
};

/** Runs ZIP/city/state validation and applies react-hook-form field errors (Client form parity). */
export async function runSubmitAddressZipValidation<T extends FieldValues>(
  options: SubmitAddressZipValidationOptions<T>
): Promise<string | null> {
  const {
    input,
    resolveStateName,
    setError,
    clearErrors,
    zipField,
    cityField,
    stateField
  } = options;

  try {
    const result = await validateAddressZipCityState(input, resolveStateName);

    if (result.fieldErrors.zip) {
      setError(zipField, {
        type: 'manual',
        message: result.fieldErrors.zip
      });
    } else {
      clearErrors(zipField);
    }

    if (result.fieldErrors.city) {
      setError(cityField, {
        type: 'manual',
        message: result.fieldErrors.city
      });
    } else {
      clearErrors(cityField);
    }

    if (result.fieldErrors.state) {
      setError(stateField, {
        type: 'manual',
        message: result.fieldErrors.state
      });
    } else {
      clearErrors(stateField);
    }

    return result.blockingMessage;
  } catch (error) {
    console.error('Error validating zip code on submit:', error);
    setError(zipField, {
      type: 'manual',
      message: ADDRESS_ZIP_CITY_STATE_MESSAGES.unableToVerify
    });
    return ADDRESS_ZIP_CITY_STATE_MESSAGES.unableToVerify;
  }
}
