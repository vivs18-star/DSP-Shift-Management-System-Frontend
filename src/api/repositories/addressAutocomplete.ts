import { BaseApiClient } from '@api/BaseApiClient';
import {
  normalizeAddressSuggestion,
  type AddressSuggestion,
  type RawAddressSuggestion
} from '@api/utils/addressSuggestion';

export type { AddressSuggestion };

export type AddressDetails = {
  address: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  county?: string;
  latitude?: number;
  longitude?: number;
};

export type GeocodedAddress = {
  address: string;
  latitude: number;
  longitude: number;
};

class AddressAutocompleteRepository extends BaseApiClient {
  async suggest(input: string): Promise<AddressSuggestion[]> {
    const response = await this.get<{ data: RawAddressSuggestion[] }>(
      '/address-autocomplete',
      { params: { input } }
    );
    return (response.data?.data ?? [])
      .map(normalizeAddressSuggestion)
      .filter((value): value is AddressSuggestion => value !== null);
  }

  async details(placeId: string): Promise<AddressDetails | null> {
    const response = await this.get<{ data: AddressDetails }>(
      '/address-autocomplete/details',
      { params: { placeId } }
    );
    return response.data?.data ?? null;
  }

  async geocode(address: string): Promise<GeocodedAddress | null> {
    const response = await this.get<{ data: GeocodedAddress }>(
      '/address-autocomplete/geocode',
      { params: { address } }
    );
    return response.data?.data ?? null;
  }

  async geocodeByZip(zipCode: string): Promise<AddressDetails | null> {
    const clean = zipCode.replace(/\D/g, '').slice(0, 5);
    if (clean.length !== 5) return null;
    try {
      const response = await this.get<{ data: AddressDetails | null }>(
        '/address-autocomplete/geocode-zip',
        { params: { zipCode: clean } }
      );
      return response.data?.data ?? null;
    } catch {
      return null;
    }
  }
}

export const addressAutocompleteRepository =
  new AddressAutocompleteRepository();
