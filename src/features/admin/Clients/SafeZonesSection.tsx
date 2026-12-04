import { useMemo, useState } from 'react';

import { useGetOrganizationSettings } from '@api/organization';
import {
  MAX_CLIENT_SAFE_ZONES,
  type ClientSafeZone
} from '@features/admin/Clients/safeZones.constants';
import { geofenceDistanceToMeters } from '@helper/clockOutReminder.util';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import SafeZoneModal from './SafeZoneModal';
import SafeZoneNetMapModal from './SafeZoneNetMapModal';

import type { GeofenceDistanceUnit } from '@constant/index';

type SafeZonesSectionProps = {
  zones: ClientSafeZone[];
  onChange: (zones: ClientSafeZone[]) => void;
  primaryAddress?: string;
  /** Hide the built-in title when a page section heading is shown above. */
  hideTitle?: boolean;
  readOnly?: boolean;
  viewAllowClassName?: string;
};

export default function SafeZonesSection({
  zones,
  onChange,
  primaryAddress,
  hideTitle = false,
  readOnly = false,
  viewAllowClassName
}: SafeZonesSectionProps) {
  const { t } = useTranslation('clients');
  const { data: orgSettings } = useGetOrganizationSettings();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNetMapOpen, setIsNetMapOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const radiusValue = Number(orgSettings?.geofenceTolerance ?? 328.084);
  const radiusUnit = (orgSettings?.geofenceToleranceUnit ??
    'FEET') as GeofenceDistanceUnit;
  const radiusMeters = geofenceDistanceToMeters(
    Number.isFinite(radiusValue) && radiusValue > 0 ? radiusValue : 328.084,
    radiusUnit
  );
  const radiusLabel = useMemo(() => {
    const unitLabel =
      radiusUnit === 'MILES'
        ? t('form.safeZoneUnitMiles')
        : t('form.safeZoneUnitFeet');
    const rounded =
      radiusUnit === 'MILES'
        ? Number(radiusValue.toFixed(2))
        : Math.round(radiusValue);
    return `${rounded} ${unitLabel}`;
  }, [radiusUnit, radiusValue, t]);

  const editingZone =
    editingIndex != null ? (zones[editingIndex] ?? null) : null;
  const hasMappableZone = zones.some(
    (zone) => Number.isFinite(zone.latitude) && Number.isFinite(zone.longitude)
  );
  const canViewNet =
    hasMappableZone || (primaryAddress?.trim().length ?? 0) >= 3;

  const openAdd = () => {
    if (zones.length >= MAX_CLIENT_SAFE_ZONES) return;
    setEditingIndex(null);
    setIsModalOpen(true);
  };

  const openEdit = (index: number) => {
    setEditingIndex(index);
    setIsModalOpen(true);
  };

  const handleSave = (zone: ClientSafeZone) => {
    if (editingIndex == null) {
      onChange([...zones, zone].slice(0, MAX_CLIENT_SAFE_ZONES));
      return;
    }
    onChange(
      zones.map((item, index) => (index === editingIndex ? zone : item))
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {!hideTitle ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {t('form.safeZonesTitle')}
            </h3>
            {canViewNet && zones.length ? (
              <button
                type="button"
                className={clsx(
                  'text-sm font-medium text-primary hover:underline shrink-0',
                  viewAllowClassName
                )}
                onClick={() => setIsNetMapOpen(true)}
              >
                {t('form.viewAllSafeZones')}
              </button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {t('form.safeZonesHint', { radius: radiusLabel })}
          </p>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {t('form.safeZonesHint', { radius: radiusLabel })}
          </p>
          {canViewNet && zones.length ? (
            <button
              type="button"
              className={clsx(
                'text-sm font-medium text-primary hover:underline shrink-0',
                viewAllowClassName
              )}
              onClick={() => setIsNetMapOpen(true)}
            >
              {t('form.viewAllSafeZones')}
            </button>
          ) : null}
        </div>
      )}
      {zones.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-center text-sm text-muted-foreground">
          {t('form.safeZonesEmpty')}
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {zones.map((zone, index) => (
            <li
              key={zone.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {index + 1}. {zone.label}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {zone.address}
                </p>
              </div>
              {readOnly ? null : (
                <div className="flex shrink-0 items-center">
                  <Button
                    type="button"
                    variant="none"
                    className="p-1.5! min-w-0"
                    onClick={() => openEdit(index)}
                    icon={
                      <Icon
                        name="edit"
                        className="icon-wrapper h-4 w-4 text-primary"
                      />
                    }
                    aria-label={t('form.editSafeZone')}
                  />
                  <Button
                    type="button"
                    variant="none"
                    className="p-1.5! min-w-0"
                    onClick={() =>
                      onChange(
                        zones.filter((_, zoneIndex) => zoneIndex !== index)
                      )
                    }
                    icon={
                      <Icon
                        name="delete"
                        className="icon-wrapper h-4 w-4 text-red"
                      />
                    }
                    aria-label={t('form.removeSafeZone')}
                  />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {!readOnly && zones.length < MAX_CLIENT_SAFE_ZONES ? (
        <Button
          type="button"
          variant="outline"
          title={t('form.addSafeZone')}
          onClick={openAdd}
          icon={<Icon name="plus" className="icon-wrapper h-4 w-4" />}
          isIconFirst
          className="rounded-10px! w-full sm:w-auto"
          parentClassName="self-start"
        />
      ) : null}
      <SafeZoneModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialZone={editingZone}
        radiusMeters={radiusMeters}
        radiusLabel={radiusLabel}
      />
      <SafeZoneNetMapModal
        isOpen={isNetMapOpen}
        onClose={() => setIsNetMapOpen(false)}
        zones={zones}
        radiusMeters={radiusMeters}
        radiusLabel={radiusLabel}
        primaryAddress={primaryAddress}
      />
    </div>
  );
}
