import { useEffect, useMemo, useState } from 'react';

import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import {
  toSafeZoneMapMarkers,
  type ClientSafeZone
} from '@features/admin/Clients/safeZones.constants';
import MapBox from '@lib/Common/Map/MapBox';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type SafeZoneNetMapModalProps = {
  isOpen: boolean;
  onClose: () => void;
  zones: ClientSafeZone[];
  radiusMeters: number;
  radiusLabel: string;
  primaryAddress?: string;
};

export default function SafeZoneNetMapModal({
  isOpen,
  onClose,
  zones,
  radiusMeters,
  radiusLabel,
  primaryAddress
}: SafeZoneNetMapModalProps) {
  const { t } = useTranslation('clients');
  const [primary, setPrimary] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = primaryAddress?.trim() ?? '';
    if (trimmed.length < 3) {
      setPrimary(null);
      return;
    }

    let cancelled = false;
    setIsLocating(true);
    void addressAutocompleteRepository
      .geocode(trimmed)
      .then((geocoded) => {
        if (cancelled) return;
        if (
          geocoded &&
          Number.isFinite(geocoded.latitude) &&
          Number.isFinite(geocoded.longitude)
        ) {
          setPrimary({
            latitude: geocoded.latitude,
            longitude: geocoded.longitude
          });
          return;
        }
        setPrimary(null);
      })
      .catch(() => {
        if (!cancelled) setPrimary(null);
      })
      .finally(() => {
        if (!cancelled) setIsLocating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, primaryAddress]);

  const markers = useMemo(
    () =>
      toSafeZoneMapMarkers(
        zones,
        primary ? { ...primary, label: t('form.safeZonePrimaryLabel') } : null
      ),
    [primary, t, zones]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('form.viewAllSafeZonesTitle')}
      width="lg"
      id="client-safe-zone-net-modal"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t('form.viewAllSafeZonesHint', { radius: radiusLabel })}
        </p>
        <div className="relative overflow-hidden rounded-14px border border-border bg-muted/30 h-[420px]">
          {markers.length > 0 ? (
            <MapBox
              markers={markers}
              fitToMarkers
              zoom={13}
              radiusMeters={radiusMeters}
              dragging
              scrollWheelZoom
              zoomControl
              attributionControl
            />
          ) : (
            <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
              {isLocating
                ? t('form.safeZoneMapLoading')
                : t('form.viewAllSafeZonesEmpty')}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
