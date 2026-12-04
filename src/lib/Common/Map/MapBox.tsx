import { useEffect } from 'react';

import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip as LeafletTooltip,
  useMap,
  useMapEvents
} from 'react-leaflet';

// Fix for React-Leaflet default marker icons not showing in Vite/Webpack
type LeafletIconProto = typeof L.Icon.Default.prototype & {
  _getIconUrl?: string;
};
delete (L.Icon.Default.prototype as LeafletIconProto)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow
});

const CIRCLE_STYLE = {
  color: '#15803d',
  fillColor: '#22c55e',
  fillOpacity: 0.2,
  weight: 2
};

export type MapMarkerPoint = {
  id?: string;
  lat: number;
  lng: number;
  label?: string;
};

function Recenter({
  lat,
  lng,
  zoom
}: {
  lat: number;
  lng: number;
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], zoom);
  }, [lat, lng, map, zoom]);
  return null;
}

function FitBounds({
  markers,
  radiusMeters
}: {
  markers: MapMarkerPoint[];
  radiusMeters?: number;
}) {
  const map = useMap();
  const signature = markers
    .map((marker) => `${marker.lat},${marker.lng}`)
    .join('|');

  useEffect(() => {
    const points = signature
      .split('|')
      .map((pair) => {
        const [lat, lng] = pair.split(',').map(Number);
        return Number.isFinite(lat) && Number.isFinite(lng)
          ? { lat, lng }
          : null;
      })
      .filter((point): point is { lat: number; lng: number } => point !== null);
    if (points.length === 0) return;

    // LatLng.toBounds does not need a map instance. Circle.getBounds() does,
    // and throws `layerPointToLatLng` if the circle was never added to one.
    const bounds = L.latLngBounds(
      points.map((point) => L.latLng(point.lat, point.lng))
    );
    if (radiusMeters && radiusMeters > 0) {
      for (const point of points) {
        bounds.extend(L.latLng(point.lat, point.lng).toBounds(radiusMeters));
      }
    }

    const id = window.setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
    }, 80);
    return () => window.clearTimeout(id);
  }, [map, radiusMeters, signature]);

  return null;
}

function InvalidateSize() {
  const map = useMap();
  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 80);
    return () => window.clearTimeout(id);
  }, [map]);
  return null;
}

function MapClickHandler({
  onMapClick
}: {
  onMapClick: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    click(event) {
      onMapClick(event.latlng.lat, event.latlng.lng);
    }
  });
  return null;
}

export interface MapViewProps {
  lat?: number;
  long?: number;
  zoom: number;
  accuracy?: number;
  dragging?: boolean;
  doubleClickZoom?: boolean;
  scrollWheelZoom?: boolean;
  attributionControl?: boolean;
  zoomControl?: boolean;
  /** Geofence / safe-zone radius in meters. Drawn as a circle on the OSM map. */
  radiusMeters?: number;
  /** Extra pins (and labels) drawn together as one geofence net. */
  markers?: MapMarkerPoint[];
  fitToMarkers?: boolean;
  onMapClick?: (latitude: number, longitude: number) => void;
}

export const MapBox = ({
  lat,
  long,
  zoom = 10,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  accuracy: _accuracy,
  dragging = false,
  doubleClickZoom = false,
  scrollWheelZoom = false,
  attributionControl = false,
  zoomControl = false,
  radiusMeters,
  markers,
  fitToMarkers = false,
  onMapClick
}: MapViewProps) => {
  const points: MapMarkerPoint[] =
    markers && markers.length > 0
      ? markers
      : Number.isFinite(lat) && Number.isFinite(long)
        ? [{ lat: Number(lat), lng: Number(long) }]
        : [];

  if (points.length === 0) return null;

  const center: [number, number] = [points[0].lat, points[0].lng];
  const interactive = Boolean(onMapClick) || dragging || fitToMarkers;
  const shouldFit = fitToMarkers || points.length > 1;

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      dragging={interactive || dragging}
      doubleClickZoom={interactive || doubleClickZoom}
      scrollWheelZoom={interactive || scrollWheelZoom}
      attributionControl={attributionControl}
      zoomControl={interactive || zoomControl}
      style={{
        height: '100%',
        width: '100%',
        overflow: 'hidden',
        borderRadius: '14px',
        cursor: onMapClick ? 'crosshair' : undefined
      }}
    >
      <TileLayer
        attribution="© OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {shouldFit ? (
        <FitBounds markers={points} radiusMeters={radiusMeters} />
      ) : (
        <Recenter lat={center[0]} lng={center[1]} zoom={zoom} />
      )}
      <InvalidateSize />
      {onMapClick ? <MapClickHandler onMapClick={onMapClick} /> : null}
      {points.map((point, index) =>
        radiusMeters && radiusMeters > 0 ? (
          <Circle
            key={`circle-${point.id ?? index}`}
            center={[point.lat, point.lng]}
            radius={radiusMeters}
            pathOptions={CIRCLE_STYLE}
          />
        ) : null
      )}
      {points.map((point, index) => (
        <Marker
          key={`pin-${point.id ?? index}`}
          position={[point.lat, point.lng]}
        >
          {point.label ? (
            <LeafletTooltip
              permanent
              direction="top"
              offset={[0, -12]}
              className="safe-zone-map-label"
            >
              {point.label}
            </LeafletTooltip>
          ) : null}
        </Marker>
      ))}
    </MapContainer>
  );
};
export default MapBox;
