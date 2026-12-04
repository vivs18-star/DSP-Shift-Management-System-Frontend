export type PlaceAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

export type PlaceLike = {
  formatted_address?: string;
  address_components?: PlaceAddressComponent[];
  geometry?: {
    location?: {
      lat: () => number;
      lng: () => number;
    };
  };
};

export type FormattedPlaceAddress = {
  address: string;
  latitude?: number;
  longitude?: number;
};

/**
 * Builds a mailing line from Google Place Autocomplete `address_components`,
 * matching the Places Autocomplete Address Form sample.
 */
export function formatPlaceAddress(
  place: PlaceLike
): FormattedPlaceAddress | null {
  let street = '';
  let postcode = '';
  let city = '';
  let state = '';
  let country = '';
  let unit = '';

  for (const component of place.address_components ?? []) {
    const componentType = component.types[0];
    switch (componentType) {
      case 'street_number': {
        street = `${component.long_name} ${street}`;
        break;
      }
      case 'route': {
        street += component.short_name;
        break;
      }
      case 'subpremise': {
        unit = component.long_name;
        break;
      }
      case 'postal_code': {
        postcode = `${component.long_name}${postcode}`;
        break;
      }
      case 'postal_code_suffix': {
        postcode = `${postcode}-${component.long_name}`;
        break;
      }
      case 'locality':
      case 'postal_town': {
        city = component.long_name;
        break;
      }
      case 'administrative_area_level_1': {
        state = component.short_name;
        break;
      }
      case 'country': {
        country = component.long_name;
        break;
      }
      default:
        break;
    }
  }

  const streetLine = [street.trim(), unit].filter(Boolean).join(' ');
  const composed = [
    streetLine,
    city,
    [state, postcode].filter(Boolean).join(' '),
    country
  ]
    .filter(Boolean)
    .join(', ');
  const address = (place.formatted_address?.trim() || composed).trim();
  if (!address) return null;

  const latitude = place.geometry?.location?.lat();
  const longitude = place.geometry?.location?.lng();

  return {
    address,
    ...(Number.isFinite(latitude) && Number.isFinite(longitude)
      ? { latitude, longitude }
      : {})
  };
}
