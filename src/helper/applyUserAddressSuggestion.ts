import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';

import { resolveStateDisplayName } from '@/api/locations';
import { applyAddressDetailsToForm } from '@/helper/applyAddressDetailsToForm';

import type { LocationState } from '@api/repositories/locations';
import type { AddressSuggestion } from '@api/utils/addressSuggestion';

type AddressField =
  | 'address'
  | 'city'
  | 'state'
  | 'zipCode'
  | 'county'
  | 'country';

type SetAddressValue = (
  name: AddressField,
  value: string,
  options?: { shouldValidate?: boolean; shouldDirty?: boolean }
) => unknown;

type ApplyUserAddressSuggestionOptions = {
  /** US states from the locations API for normalizing abbreviations. */
  states?: LocationState[];
  includeCounty?: boolean;
  includeCountry?: boolean;
};

/**
 * Expands a suggested address into street / city / state / ZIP (and optional county / country).
 * Lookup failures are silent so the user can keep typing manually.
 */
export async function applyUserAddressSuggestion(
  suggestion: AddressSuggestion,
  setValue: SetAddressValue,
  options: ApplyUserAddressSuggestionOptions = {}
): Promise<void> {
  setValue('address', suggestion.primary || suggestion.address, {
    shouldValidate: true,
    shouldDirty: true
  });

  try {
    const details = await addressAutocompleteRepository.details(suggestion.id);
    if (!details) return;

    const resolveState = (input: string | undefined) =>
      resolveStateDisplayName(options.states, input);

    applyAddressDetailsToForm(
      details,
      setValue as never,
      {
        address: 'address',
        city: 'city',
        state: 'state',
        zip: 'zipCode',
        ...(options.includeCounty !== false ? { county: 'county' } : {}),
        ...(options.includeCountry ? { country: 'country' } : {})
      },
      resolveState
    );
  } catch {
    // Manual entry remains available when address details fail.
  }
}
