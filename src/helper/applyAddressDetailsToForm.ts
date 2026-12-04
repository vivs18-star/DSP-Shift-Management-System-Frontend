import type { AddressDetails } from '@api/repositories/addressAutocomplete';

type SetFieldValue = (
  name: string,
  value: string,
  options?: { shouldValidate?: boolean; shouldDirty?: boolean }
) => unknown;

export type AddressFormFieldMap = {
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  county?: string;
  country?: string;
};

/**
 * Writes Google Places address parts into react-hook-form fields.
 */
export function applyAddressDetailsToForm(
  details: AddressDetails,
  setValue: SetFieldValue,
  fields: AddressFormFieldMap,
  resolveState: (input: string | undefined) => string
): void {
  if (fields.address) {
    const street = details.street?.trim() || details.address?.trim();
    if (street) {
      setValue(fields.address, street, { shouldValidate: true });
    }
  }
  if (fields.city && details.city) {
    setValue(fields.city, details.city, {
      shouldValidate: true,
      shouldDirty: true
    });
  }
  if (fields.state && details.state) {
    setValue(fields.state, resolveState(details.state), {
      shouldValidate: true,
      shouldDirty: true
    });
  }
  if (fields.zip && details.postalCode) {
    setValue(fields.zip, details.postalCode.slice(0, 5), {
      shouldValidate: true
    });
  }
  if (fields.county && details.county) {
    setValue(fields.county, details.county.trim(), {
      shouldValidate: true,
      shouldDirty: true
    });
  }
  if (fields.country && details.country) {
    setValue(fields.country, details.country.toUpperCase(), {
      shouldValidate: true,
      shouldDirty: true
    });
  }
}
