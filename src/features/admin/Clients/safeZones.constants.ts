export const MAX_CLIENT_SAFE_ZONES = 5;

export type ClientSafeZone = {
  id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
};

export const createEmptySafeZone = (): ClientSafeZone => ({
  id: crypto.randomUUID(),
  label: '',
  address: '',
  latitude: Number.NaN,
  longitude: Number.NaN
});

export type SafeZoneMapMarker = {
  id: string;
  lat: number;
  lng: number;
  label: string;
};

const hasCoordinates = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) && Number.isFinite(longitude);

export function toSafeZoneMapMarkers(
  zones: ClientSafeZone[],
  primary?: { latitude: number; longitude: number; label: string } | null
): SafeZoneMapMarker[] {
  const markers: SafeZoneMapMarker[] = [];
  if (
    primary &&
    hasCoordinates(primary.latitude, primary.longitude) &&
    primary.label.trim()
  ) {
    markers.push({
      id: 'primary',
      lat: primary.latitude,
      lng: primary.longitude,
      label: primary.label.trim()
    });
  }
  for (const zone of zones) {
    if (!hasCoordinates(zone.latitude, zone.longitude)) continue;
    markers.push({
      id: zone.id,
      lat: zone.latitude,
      lng: zone.longitude,
      label: zone.label.trim() || zone.address.trim()
    });
  }
  return markers;
}
