import { useEffect, useState } from 'react';

import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import MapBox from '@lib/Common/Map/MapBox';
import Modal from '@lib/Common/Modal';
import { usePlacesAddressAutocomplete } from '@lib/googleMaps/usePlacesAddressAutocomplete';
import { useTranslation } from 'react-i18next';

import type { AddressSuggestion } from '@api/utils/addressSuggestion';
import type { ClientSafeZone } from '@features/admin/Clients/safeZones.constants';
import type { FormattedPlaceAddress } from '@lib/googleMaps/formatPlaceAddress';

type SafeZoneModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSave: (zone: ClientSafeZone) => void;
  initialZone: ClientSafeZone | null;
  radiusMeters: number;
  radiusLabel: string;
};

const hasCoordinates = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) && Number.isFinite(longitude);

function zoomForRadiusMeters(radiusMeters: number): number {
  if (radiusMeters >= 16093) return 10;
  if (radiusMeters >= 1609) return 13;
  if (radiusMeters >= 400) return 14;
  if (radiusMeters >= 150) return 15;
  return 16;
}

export default function SafeZoneModal({
  isOpen,
  onClose,
  onSave,
  initialZone,
  radiusMeters,
  radiusLabel
}: SafeZoneModalProps) {
  const { t } = useTranslation('clients');
  const googleMapsKey =
    import.meta.env.VITE_GOOGLE_TRANSLATE_API_KEY?.trim() ?? '';
  const [addressInput, setAddressInput] = useState<HTMLInputElement | null>(
    null
  );
  const [id, setId] = useState<string>(() => crypto.randomUUID());
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(Number.NaN);
  const [longitude, setLongitude] = useState(Number.NaN);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useGoogleWidget, setUseGoogleWidget] = useState(() =>
    Boolean(googleMapsKey)
  );

  useEffect(() => {
    if (!isOpen) return;
    setId(initialZone?.id ?? crypto.randomUUID());
    setLabel(initialZone?.label ?? '');
    setAddress(initialZone?.address ?? '');
    setLatitude(initialZone?.latitude ?? Number.NaN);
    setLongitude(initialZone?.longitude ?? Number.NaN);
    setError(null);
  }, [initialZone, isOpen]);

  const applyCoordinates = async (
    nextLat: number,
    nextLng: number,
    nextAddress?: string
  ) => {
    setLatitude(nextLat);
    setLongitude(nextLng);
    if (nextAddress) {
      setAddress(nextAddress);
      return;
    }
    try {
      const reversed = await getReverseGeoLocation(nextLat, nextLng);
      if (reversed.trim()) setAddress(reversed.trim());
    } catch {
      // Keep the typed address when reverse lookup is unavailable.
    }
  };

  const applyGooglePlace = async (place: FormattedPlaceAddress) => {
    setError(null);
    setAddress(place.address);
    if (
      place.latitude != null &&
      place.longitude != null &&
      Number.isFinite(place.latitude) &&
      Number.isFinite(place.longitude)
    ) {
      await applyCoordinates(place.latitude, place.longitude, place.address);
      return;
    }
    setIsLocating(true);
    try {
      const geocoded = await addressAutocompleteRepository.geocode(
        place.address
      );
      if (!geocoded) {
        setError(t('form.safeZoneLocateError'));
        return;
      }
      await applyCoordinates(
        geocoded.latitude,
        geocoded.longitude,
        geocoded.address || place.address
      );
    } catch {
      setError(t('form.safeZoneLocateError'));
    } finally {
      setIsLocating(false);
    }
  };

  usePlacesAddressAutocomplete({
    input: addressInput,
    enabled: isOpen && useGoogleWidget,
    apiKey: googleMapsKey,
    onPlace: (place) => {
      void applyGooglePlace(place);
    },
    onLoadError: () => setUseGoogleWidget(false)
  });

  const applySuggestedAddress = async (suggestion: AddressSuggestion) => {
    setAddress(suggestion.address);
    setError(null);
    setIsLocating(true);
    try {
      const details = await addressAutocompleteRepository.details(
        suggestion.id
      );
      if (
        details &&
        Number.isFinite(details.latitude) &&
        Number.isFinite(details.longitude)
      ) {
        await applyCoordinates(
          Number(details.latitude),
          Number(details.longitude),
          details.address || suggestion.address
        );
        return;
      }
      const geocoded = await addressAutocompleteRepository.geocode(
        suggestion.address
      );
      if (!geocoded) {
        setError(t('form.safeZoneLocateError'));
        return;
      }
      await applyCoordinates(
        geocoded.latitude,
        geocoded.longitude,
        geocoded.address
      );
    } catch {
      setError(t('form.safeZoneLocateError'));
    } finally {
      setIsLocating(false);
    }
  };

  const locateTypedAddress = async () => {
    const trimmed = address.trim();
    if (trimmed.length < 3) return;
    setIsLocating(true);
    setError(null);
    try {
      const geocoded = await addressAutocompleteRepository.geocode(trimmed);
      if (!geocoded) {
        setError(t('form.safeZoneLocateError'));
        return;
      }
      await applyCoordinates(
        geocoded.latitude,
        geocoded.longitude,
        geocoded.address
      );
    } catch {
      setError(t('form.safeZoneLocateError'));
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmit = async () => {
    const trimmedLabel = label.trim();
    const trimmedAddress = address.trim();
    if (!trimmedLabel) {
      setError(t('form.safeZoneLabelRequired'));
      return;
    }
    if (!trimmedAddress) {
      setError(t('form.safeZoneAddressRequired'));
      return;
    }

    let nextLat = latitude;
    let nextLng = longitude;
    if (!hasCoordinates(nextLat, nextLng)) {
      setIsLocating(true);
      try {
        const geocoded =
          await addressAutocompleteRepository.geocode(trimmedAddress);
        if (!geocoded) {
          setError(t('form.safeZoneLocateError'));
          return;
        }
        nextLat = geocoded.latitude;
        nextLng = geocoded.longitude;
        setLatitude(nextLat);
        setLongitude(nextLng);
      } catch {
        setError(t('form.safeZoneLocateError'));
        return;
      } finally {
        setIsLocating(false);
      }
    }

    onSave({
      id,
      label: trimmedLabel,
      address: trimmedAddress,
      latitude: nextLat,
      longitude: nextLng
    });
    onClose();
  };

  const showMap = hasCoordinates(latitude, longitude);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialZone ? t('form.editSafeZone') : t('form.addSafeZone')}
      width="lg"
      id="client-safe-zone-modal"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
            className="rounded-10px! w-full sm:w-auto"
          />
          <Button
            type="button"
            variant="filled"
            title={t('form.submit')}
            onClick={() => void handleSubmit()}
            isLoading={isLocating}
            className="rounded-10px! w-full sm:w-auto"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <InputField
          name="safeZoneLabel"
          type="text"
          isRequired
          label={t('form.safeZoneLabel')}
          placeholder={t('form.safeZoneLabelPlaceholder')}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        {useGoogleWidget ? (
          <InputField
            name="safeZoneLocation"
            type="text"
            isRequired
            label={t('form.safeZoneAddress')}
            placeholder={t('form.safeZoneAddressPlaceholder')}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            inputRef={(element) => {
              setAddressInput(element);
              return () => setAddressInput(null);
            }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        ) : (
          <AddressAutocompleteInput
            name="safeZoneLocation"
            isRequired
            label={t('form.safeZoneAddress')}
            placeholder={t('form.safeZoneAddressPlaceholder')}
            value={address}
            onChange={setAddress}
            onSelectSuggestion={(suggestion) => {
              void applySuggestedAddress(suggestion);
            }}
          />
        )}
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('form.safeZoneFindOnMap')}
            onClick={() => void locateTypedAddress()}
            isDisabled={address.trim().length < 3}
            isLoading={isLocating}
            className="rounded-10px! w-full sm:w-auto"
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground">
            {t('form.safeZoneMapTitle')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('form.safeZoneMapHint', { radius: radiusLabel })}
          </p>
          <div className="relative overflow-hidden rounded-14px border border-border bg-muted/30 h-[220px]">
            {showMap ? (
              <MapBox
                lat={latitude}
                long={longitude}
                zoom={zoomForRadiusMeters(radiusMeters)}
                radiusMeters={radiusMeters}
                attributionControl
                onMapClick={(nextLat, nextLng) => {
                  void applyCoordinates(nextLat, nextLng);
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
                {t('form.safeZoneMapEmpty')}
              </div>
            )}
          </div>
        </div>
        {error ? <p className="text-sm text-red-500">{error}</p> : null}
      </div>
    </Modal>
  );
}
