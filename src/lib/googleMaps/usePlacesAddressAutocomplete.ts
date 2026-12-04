import { useEffect, useRef } from 'react';

import {
  formatPlaceAddress,
  type FormattedPlaceAddress
} from './formatPlaceAddress';
import {
  clearGooglePlacesListeners,
  loadGoogleMapsPlaces
} from './loadGoogleMapsPlaces';

type PlacesAutocompleteInstance = {
  addListener: (eventName: string, handler: () => void) => unknown;
  getPlace: () => Parameters<typeof formatPlaceAddress>[0];
};

type UsePlacesAddressAutocompleteOptions = {
  input: HTMLInputElement | null;
  enabled: boolean;
  apiKey: string;
  onPlace: (place: FormattedPlaceAddress) => void;
  onLoadError?: () => void;
};

export function usePlacesAddressAutocomplete({
  input,
  enabled,
  apiKey,
  onPlace,
  onLoadError
}: UsePlacesAddressAutocompleteOptions) {
  const onPlaceRef = useRef(onPlace);
  const onLoadErrorRef = useRef(onLoadError);
  onPlaceRef.current = onPlace;
  onLoadErrorRef.current = onLoadError;

  useEffect(() => {
    const key = apiKey.trim();
    if (!enabled || !key || !input) return;

    let cancelled = false;
    let autocomplete: PlacesAutocompleteInstance | null = null;

    void loadGoogleMapsPlaces(key)
      .then(() => {
        if (cancelled || !input.isConnected) return;
        const Autocomplete = window.google?.maps?.places?.Autocomplete;
        if (!Autocomplete) {
          onLoadErrorRef.current?.();
          return;
        }

        autocomplete = new Autocomplete(input, {
          componentRestrictions: { country: ['us', 'ca'] },
          fields: ['address_components', 'formatted_address', 'geometry'],
          types: ['address']
        });

        autocomplete.addListener('place_changed', () => {
          if (!autocomplete) return;
          const parsed = formatPlaceAddress(autocomplete.getPlace());
          if (parsed) onPlaceRef.current(parsed);
        });
      })
      .catch(() => {
        if (!cancelled) onLoadErrorRef.current?.();
      });

    return () => {
      cancelled = true;
      if (autocomplete) clearGooglePlacesListeners(autocomplete);
    };
  }, [apiKey, enabled, input]);
}
