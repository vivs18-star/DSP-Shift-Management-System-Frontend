import {
  addressAutocompleteRepository,
  type AddressDetails
} from '@api/repositories/addressAutocomplete';

import {
  buildStreetAndZipQuery,
  normalizeCityName,
  normalizePostalCode
} from '@/helper/addressLookupUtils';

export {
  buildStreetAndZipQuery,
  countiesMatch,
  normalizeCityName,
  normalizeCountyName,
  normalizePostalCode,
  resolveCountyToOptionValue,
  streetGeocodeMatchesUserInput
} from '@/helper/addressLookupUtils';

export type ZipLookupResult = {
  city: string;
  state: string;
  county?: string;
};

/** When ZIP geocode returns city/state but omits county, try Places ZIP search. */
async function enrichZipGeocodeWithCounty(
  details: AddressDetails,
  cleanZip: string
): Promise<AddressDetails> {
  if (details.county?.trim()) return details;

  const withCounty = await lookupAddressDetailsByQuery(
    `${cleanZip}, USA`,
    cleanZip
  );
  if (withCounty?.county?.trim()) {
    return { ...details, county: withCounty.county.trim() };
  }

  return details;
}

export async function fetchCityStateFromZipCode(
  zip: string
): Promise<ZipLookupResult | null> {
  const clean = zip.replace(/\D/g, '').slice(0, 5);
  if (clean.length !== 5) return null;

  try {
    let details = await addressAutocompleteRepository.geocodeByZip(clean);
    if (!details?.city?.trim() || !details.state?.trim()) return null;

    details = await enrichZipGeocodeWithCounty(details, clean);

    return {
      city: details.city.trim(),
      state: details.state.trim(),
      ...(details.county?.trim() ? { county: details.county.trim() } : {})
    };
  } catch {
    return null;
  }
}

export async function lookupAddressDetailsByQuery(
  query: string,
  expectedZip?: string
): Promise<AddressDetails | null> {
  const trimmed = query.trim();
  if (trimmed.length < 5) return null;

  const cleanExpectedZip = expectedZip?.replace(/\D/g, '').slice(0, 5) ?? '';

  try {
    const suggestions = await addressAutocompleteRepository.suggest(trimmed);
    if (!suggestions.length) return null;

    for (const suggestion of suggestions.slice(0, 5)) {
      try {
        const details = await addressAutocompleteRepository.details(
          suggestion.id
        );
        if (!details) continue;
        if (cleanExpectedZip.length === 5) {
          const resolvedZip = normalizePostalCode(details.postalCode);
          if (resolvedZip !== cleanExpectedZip) continue;
        }
        return details;
      } catch {
        continue;
      }
    }

    if (cleanExpectedZip.length === 5) return null;

    const first = suggestions[0];
    return first ? await addressAutocompleteRepository.details(first.id) : null;
  } catch {
    return null;
  }
}

export async function lookupAddressDetailsByZipCode(
  zip: string
): Promise<AddressDetails | null> {
  const clean = zip.replace(/\D/g, '').slice(0, 5);
  if (clean.length !== 5) return null;
  try {
    const details = await addressAutocompleteRepository.geocodeByZip(clean);
    if (!details) return null;
    const resolvedZip = normalizePostalCode(details.postalCode);
    // House-number hits such as "97104 Usage Ln" carry a different postal code.
    if (resolvedZip.length === 5 && resolvedZip !== clean) return null;
    return enrichZipGeocodeWithCounty(details, clean);
  } catch {
    return null;
  }
}

/**
 * Look up address details for validating city/state against a ZIP code.
 *
 * ZIP-only — never uses street in the query, so street names or a manually
 * entered wrong city cannot be "confirmed" by geocoding the full address.
 */
export async function lookupAddressDetailsForValidation(
  street: string | undefined,
  zip: string,
  city?: string,
  state?: string
): Promise<AddressDetails | null> {
  // ZIP-only lookup. Street, city, and state stay on the signature for callers.
  void street;
  void city;
  void state;
  const cleanZip = normalizePostalCode(zip);
  if (cleanZip.length !== 5) return null;

  const zipDetails = await lookupAddressDetailsByZipCode(cleanZip);
  if (zipDetails?.city?.trim() && zipDetails.state?.trim()) {
    return zipDetails;
  }

  const zipOnlyResult = await lookupAddressDetailsByQuery(
    `${cleanZip}, USA`,
    cleanZip
  );
  if (zipOnlyResult?.city?.trim() && zipOnlyResult.state?.trim()) {
    const resolvedZip = normalizePostalCode(zipOnlyResult.postalCode);
    if (resolvedZip === cleanZip) {
      return zipOnlyResult;
    }
  }

  return null;
}

/** Resolve a street + ZIP to canonical address details (for zip/street consistency). */
export async function lookupStreetAddressDetailsForValidation(
  street: string | undefined,
  zip: string
): Promise<AddressDetails | null> {
  const cleanZip = normalizePostalCode(zip);
  if (cleanZip.length !== 5) return null;

  const trimmedStreet = street?.trim() ?? '';
  if (trimmedStreet.length < 3) return null;

  const query = buildStreetAndZipQuery(trimmedStreet, cleanZip);
  if (!query) return null;

  const byStreet = await lookupAddressDetailsByQuery(query, cleanZip);
  if (byStreet?.city?.trim() && byStreet.state?.trim()) {
    return byStreet;
  }

  const relaxed = await lookupAddressDetailsByQuery(query);
  if (relaxed?.city?.trim() && relaxed.state?.trim()) {
    const resolvedZip = normalizePostalCode(relaxed.postalCode);
    if (!resolvedZip || resolvedZip === cleanZip) {
      return relaxed;
    }
  }

  return null;
}

export const ADDRESS_ZIP_CITY_STATE_MESSAGES = {
  invalidZip: 'Pincode is invalid',
  cityRequired: 'City is required',
  stateRequired: 'State is required',
  invalidCity: 'Invalid city for the provided Zip code',
  invalidState: 'Invalid state for the provided Zip code',
  zipNotFound: 'ZIP code was not found',
  unableToVerify: 'Unable to verify zip code. Please try again.'
} as const;

export type AddressZipCityStateInput = {
  street?: string;
  zip?: string;
  city?: string;
  state?: string;
};

export type AddressZipCityStateFieldErrors = {
  zip?: string;
  city?: string;
  state?: string;
};

export type AddressZipCityStateValidationResult = {
  blockingMessage: string | null;
  fieldErrors: AddressZipCityStateFieldErrors;
};

/**
 * Validates that city/state match Google ZIP (and optional street) lookup — same rules as Client save.
 */
export async function validateAddressZipCityState(
  input: AddressZipCityStateInput,
  resolveStateName: (value: string | undefined) => string
): Promise<AddressZipCityStateValidationResult> {
  const userZip = normalizePostalCode(input.zip ?? '');
  const userCity = normalizeCityName(String(input.city ?? ''));
  const userState = resolveStateName(String(input.state ?? ''))
    .toLowerCase()
    .trim();

  if (!userZip || userZip.length !== 5) {
    return {
      blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidZip,
      fieldErrors: { zip: ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidZip }
    };
  }

  if (!userCity) {
    return {
      blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.cityRequired,
      fieldErrors: { city: ADDRESS_ZIP_CITY_STATE_MESSAGES.cityRequired }
    };
  }

  if (!userState) {
    return {
      blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.stateRequired,
      fieldErrors: { state: ADDRESS_ZIP_CITY_STATE_MESSAGES.stateRequired }
    };
  }

  const zipDetails = await lookupAddressDetailsForValidation(
    input.street,
    input.zip ?? ''
  );

  if (!zipDetails?.city?.trim() || !zipDetails.state?.trim()) {
    return {
      blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.zipNotFound,
      fieldErrors: { zip: ADDRESS_ZIP_CITY_STATE_MESSAGES.zipNotFound }
    };
  }

  const apiCity = normalizeCityName(zipDetails.city);
  const apiState = resolveStateName(String(zipDetails.state ?? ''))
    .toLowerCase()
    .trim();

  const streetDetails = await lookupStreetAddressDetailsForValidation(
    input.street,
    input.zip ?? ''
  );
  const streetZip = normalizePostalCode(streetDetails?.postalCode);
  if (streetZip.length === 5 && userZip !== streetZip) {
    return {
      blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidZip,
      fieldErrors: { zip: ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidZip }
    };
  }

  const validCities = new Set([apiCity]);
  const validStates = new Set([apiState]);

  if (
    streetDetails?.city?.trim() &&
    streetDetails.state?.trim() &&
    streetZip === userZip
  ) {
    const streetCity = normalizeCityName(streetDetails.city);
    const streetState = resolveStateName(String(streetDetails.state ?? ''))
      .toLowerCase()
      .trim();
    validCities.add(streetCity);
    validStates.add(streetState);
  }

  const fieldErrors: AddressZipCityStateFieldErrors = {};
  let hasMatchError = false;

  if (!validCities.has(userCity)) {
    fieldErrors.city = ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidCity;
    hasMatchError = true;
  }

  if (!validStates.has(userState)) {
    fieldErrors.state = ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidState;
    hasMatchError = true;
  }

  if (!hasMatchError) {
    return { blockingMessage: null, fieldErrors: {} };
  }

  return {
    blockingMessage: ADDRESS_ZIP_CITY_STATE_MESSAGES.invalidCity,
    fieldErrors
  };
}
