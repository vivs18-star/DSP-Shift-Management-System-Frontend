import { useEffect, useMemo, useState } from 'react';

import {
  mapCountyNameToGeoName,
  normalizeDspCountyName,
  oregonCountyLabelFromMapName
} from '@features/admin/Users/utils/dspCountyUtils';
import { OREGON_GEOJSON_URL } from '@features/admin/Users/utils/oregonCounties';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import SectionLoader from '@lib/Common/Loader/Spinner';
import clsx from 'clsx';
import L from 'leaflet';
import { useTranslation } from 'react-i18next';
import {
  GeoJSON as LeafletGeoJSON,
  MapContainer,
  TileLayer,
  useMap
} from 'react-leaflet';

import type { Feature, GeoJsonObject } from 'geojson';

type CountyFeatureProps = {
  NAME?: string;
  name?: string;
};

function FitOregonBounds() {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(
      [
        [42.0, -124.6],
        [46.3, -116.5]
      ],
      { padding: [16, 16] }
    );
  }, [map]);
  return null;
}

type Props = {
  selectedCounty: string | null;
  onSelectCounty: (countyLabel: string) => void;
  className?: string;
};

const OregonCountyMap = ({
  selectedCounty,
  onSelectCounty,
  className
}: Props) => {
  const { t } = useTranslation('users');
  const [geoJson, setGeoJson] = useState<GeoJsonObject | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );

  useEffect(() => {
    let cancelled = false;
    setLoadState('loading');
    fetch(OREGON_GEOJSON_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load map data');
        return res.json() as Promise<GeoJsonObject>;
      })
      .then((data) => {
        if (cancelled) return;
        setGeoJson(data);
        setLoadState('ready');
      })
      .catch(() => {
        if (!cancelled) setLoadState('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedNorm = normalizeDspCountyName(selectedCounty);

  const styleFeature = useMemo(
    () => (feature?: Feature) => {
      const props = (feature?.properties ?? {}) as CountyFeatureProps;
      const mapName = props.NAME ?? props.name ?? '';
      const label = oregonCountyLabelFromMapName(mapName);
      const isSelected =
        selectedNorm.length > 0 &&
        normalizeDspCountyName(label) === selectedNorm;
      return {
        fillColor: isSelected ? '#2563eb' : '#93c5fd',
        weight: isSelected ? 2 : 1,
        opacity: 1,
        color: isSelected ? '#1d4ed8' : '#64748b',
        fillOpacity: isSelected ? 0.55 : 0.35
      };
    },
    [selectedNorm]
  );

  const onEachFeature = (feature: Feature, layer: L.Layer) => {
    const props = (feature.properties ?? {}) as CountyFeatureProps;
    const mapName = props.NAME ?? props.name ?? '';
    const label = oregonCountyLabelFromMapName(mapName);
    layer.bindTooltip(label.replace(/\s+County$/i, ''), {
      sticky: true,
      className: 'safe-zone-map-label'
    });
    layer.on({
      click: () => onSelectCounty(label),
      mouseover: (e) => {
        const target = e.target as L.Path;
        target.setStyle({ fillOpacity: 0.65, weight: 2 });
      },
      mouseout: (e) => {
        const geoLayer = e.target as L.Path & {
          feature?: Feature;
        };
        const style = styleFeature(geoLayer.feature);
        geoLayer.setStyle(style);
      }
    });
  };

  if (loadState === 'loading') {
    return (
      <div
        className={clsx(
          'flex min-h-[320px] items-center justify-center rounded-10px border border-border bg-card',
          className
        )}
      >
        <SectionLoader />
      </div>
    );
  }

  if (loadState === 'error' || !geoJson) {
    return (
      <div
        className={clsx(
          'flex min-h-[320px] items-center justify-center rounded-10px border border-border bg-card px-6',
          className
        )}
      >
        <DataNotFound
          parentClassName="!py-0 text-center"
          title={t('countyMap.loadErrorTitle')}
          description={t('countyMap.loadErrorDescription')}
        />
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'rounded-10px border border-border overflow-hidden bg-card',
        className
      )}
    >
      <MapContainer
        center={[44.1, -120.5]}
        zoom={6}
        scrollWheelZoom
        className="h-[min(420px,55vh)] w-full z-0"
        aria-label={t('countyMap.mapAria')}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitOregonBounds />
        <LeafletGeoJSON
          key={selectedCounty ?? 'none'}
          data={geoJson}
          style={styleFeature}
          onEachFeature={onEachFeature}
        />
      </MapContainer>
      {selectedCounty ? (
        <p className="px-4 py-2 text-sm text-muted-foreground border-t border-border">
          {t('countyMap.selectedCounty', {
            county: mapCountyNameToGeoName(selectedCounty)
          })}
        </p>
      ) : (
        <p className="px-4 py-2 text-sm text-muted-foreground border-t border-border">
          {t('countyMap.selectPrompt')}
        </p>
      )}
    </div>
  );
};

export default OregonCountyMap;
