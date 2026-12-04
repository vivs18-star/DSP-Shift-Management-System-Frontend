import { useEffect, useMemo, useState } from 'react';

import {
  useGetOrganizationSettings,
  useUpdateOrganizationSettings
} from '@api/organization';
import {
  DATA_RETENTION_OPTIONS,
  GEOFENCE_DISTANCE_UNITS
} from '@constant/index';
import { yupResolver } from '@hookform/resolvers/yup';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { SelectOption } from '@lib/Common/Select';
import {
  OrganizationRulesSettingsTab,
  SystemSettingsSchema,
  SystemSettingsSchemaType
} from '@schema/systemSettingsSchema';
import clsx from 'clsx';
import { Controller, SubmitHandler, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { OrganizationData } from '@api/repositories/organization';

interface OrganizationRulesTabProps {
  description: string;
}

const SETTINGS_TABS: OrganizationRulesSettingsTab[] = ['ORGANIZATIONAL', 'DSP'];

const SelectFieldEditIcon = ({
  visible,
  onClick,
  ariaLabel
}: {
  visible: boolean;
  onClick: () => void;
  ariaLabel: string;
}) =>
  visible ? (
    <button
      type="button"
      className="absolute right-10 top-[2.875rem] z-10 -translate-y-1/2 flex items-center justify-center text-muted-foreground hover:text-foreground"
      onClick={onClick}
      aria-label={ariaLabel}
    >
      <Icon name="edit" className="h-4 w-4" />
    </button>
  ) : null;

const OrganizationRulesTab = ({ description }: OrganizationRulesTabProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const [activeSettingsTab, setActiveSettingsTab] =
    useState<OrganizationRulesSettingsTab>('ORGANIZATIONAL');
  const [isEditing, setIsEditing] = useState(false);
  const perm = usePermission('SETTINGS');

  const dataRetentionOptions = useMemo<SelectOption[]>(
    () =>
      DATA_RETENTION_OPTIONS.map((option) => ({
        value: option.value,
        label: t(`organizationRules.dataRetentionOptions.${option.value}`)
      })),
    [t]
  );

  const distanceUnitOptions = useMemo<SelectOption[]>(
    () =>
      GEOFENCE_DISTANCE_UNITS.map((option) => ({
        value: option.value,
        label: t(
          `organizationRules.clockOutReminder.distanceUnits.${option.value}`
        )
      })),
    [t]
  );

  const {
    control,
    handleSubmit,
    register,
    formState: { errors },
    reset
  } = useForm<SystemSettingsSchemaType>({
    mode: 'onSubmit',
    resolver: yupResolver(SystemSettingsSchema)
  });

  const { data: settingsDataRaw } = useGetOrganizationSettings();
  const settingsData = settingsDataRaw as OrganizationData | undefined;

  const { mutate: updateSettings, isPending: isUpdating } =
    useUpdateOrganizationSettings();

  const buildFormValues = (
    data: OrganizationData
  ): SystemSettingsSchemaType => ({
    geofenceTolerance: Number(data.geofenceTolerance),
    geofenceToleranceUnit: data.geofenceToleranceUnit ?? 'FEET',
    geofenceSuggestionClockInCount: Number(
      data.geofenceSuggestionClockInCount ?? 3
    ),
    dataRetention: data.dataRetention,
    clockOutReminderDistanceValue: Number(
      data.clockOutReminderDistanceValue ?? 0.5
    ),
    clockOutReminderDistanceUnit: data.clockOutReminderDistanceUnit ?? 'MILES',
    clockOutReminderHours: Number(data.clockOutReminderHours ?? 8),
    mileageLowBalanceThreshold: Number(data.mileageLowBalanceThreshold ?? 10)
  });

  useEffect(() => {
    if (settingsData) {
      reset(buildFormValues(settingsData));
    }
  }, [settingsData, reset]);

  const onSubmit: SubmitHandler<SystemSettingsSchemaType> = (data) => {
    updateSettings(data, {
      onSuccess: () => {
        setIsEditing(false);
      }
    });
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (settingsData) {
      reset(buildFormValues(settingsData));
    }
  };

  const showFieldEdit = !isEditing && perm.canEdit;
  const startEditing = () => setIsEditing(true);
  const editButtonLabel = t('common:buttons.edit');
  const fieldEditIconProps = showFieldEdit
    ? {
        icon: 'edit' as const,
        iconLast: true,
        onIconClick: startEditing,
        iconClassName: 'pointer-events-auto'
      }
    : {};

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>

      <div className="border border-border p-5 rounded-14px bg-card">
        <div className="flex flex-wrap border-b border-border mb-5">
          {SETTINGS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveSettingsTab(tab)}
              className={clsx(
                'px-3 py-2 text-sm font-medium border-b-2 transition-colors',
                activeSettingsTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`organizationRules.settingsTabs.${tab}`)}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="flex flex-col gap-5">
            {activeSettingsTab === 'ORGANIZATIONAL' ? (
              <>
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <InputField
                      label={t('organizationRules.geofenceToleranceLabel')}
                      name="geofenceTolerance"
                      placeholder={t(
                        'organizationRules.geofenceTolerancePlaceholder'
                      )}
                      register={register}
                      type="number"
                      step="any"
                      error={errors.geofenceTolerance?.message}
                      isDisabled={!isEditing}
                      {...fieldEditIconProps}
                    />
                    <Controller
                      name="geofenceToleranceUnit"
                      control={control}
                      render={({ field: { onChange, value } }) => (
                        <div className="relative">
                          <Select
                            label={t(
                              'organizationRules.geofenceToleranceUnitLabel'
                            )}
                            placeholder={t(
                              'organizationRules.geofenceToleranceUnitPlaceholder'
                            )}
                            isDisabled={!isEditing}
                            options={distanceUnitOptions}
                            value={
                              distanceUnitOptions.find(
                                (c) => c.value === value
                              ) || null
                            }
                            onChange={(val) => {
                              const option = Array.isArray(val) ? val[0] : val;
                              onChange(option?.value);
                            }}
                            error={errors.geofenceToleranceUnit?.message}
                          />
                          <SelectFieldEditIcon
                            visible={showFieldEdit}
                            onClick={startEditing}
                            ariaLabel={editButtonLabel}
                          />
                        </div>
                      )}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground font-normal leading-4 -mt-2">
                    {t('organizationRules.geofenceToleranceHint')}
                  </span>
                </div>

                <InputField
                  label={t(
                    'organizationRules.geofenceSuggestionClockInCountLabel'
                  )}
                  name="geofenceSuggestionClockInCount"
                  placeholder={t(
                    'organizationRules.geofenceSuggestionClockInCountPlaceholder'
                  )}
                  register={register}
                  type="number"
                  step="1"
                  error={errors.geofenceSuggestionClockInCount?.message}
                  isDisabled={!isEditing}
                  {...fieldEditIconProps}
                />
                <span className="text-xs text-muted-foreground font-normal leading-4 -mt-2">
                  {t('organizationRules.geofenceSuggestionClockInCountHint')}
                </span>

                <Controller
                  name="dataRetention"
                  control={control}
                  render={({ field: { onChange, value } }) => (
                    <div className="relative">
                      <Select
                        label={t('organizationRules.dataRetentionLabel')}
                        placeholder={t(
                          'organizationRules.dataRetentionPlaceholder'
                        )}
                        isDisabled={!isEditing}
                        options={dataRetentionOptions}
                        value={
                          dataRetentionOptions.find((c) => c.value === value) ||
                          null
                        }
                        onChange={(val) => {
                          const option = Array.isArray(val) ? val[0] : val;
                          onChange(option?.value);
                        }}
                        error={errors.dataRetention?.message}
                      />
                      <SelectFieldEditIcon
                        visible={showFieldEdit}
                        onClick={startEditing}
                        ariaLabel={editButtonLabel}
                      />
                    </div>
                  )}
                />

                <InputField
                  label={t('organizationRules.mileageLowBalanceThresholdLabel')}
                  name="mileageLowBalanceThreshold"
                  placeholder={t(
                    'organizationRules.mileageLowBalanceThresholdPlaceholder'
                  )}
                  register={register}
                  type="number"
                  step="any"
                  error={errors.mileageLowBalanceThreshold?.message}
                  isDisabled={!isEditing}
                  {...fieldEditIconProps}
                />
                <span className="text-xs text-muted-foreground font-normal leading-4 -mt-2">
                  {t('organizationRules.mileageLowBalanceThresholdHint')}
                </span>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground leading-4">
                  {t('organizationRules.clockOutReminder.sectionDescription')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <InputField
                    label={t(
                      'organizationRules.clockOutReminder.distanceValueLabel'
                    )}
                    name="clockOutReminderDistanceValue"
                    placeholder={t(
                      'organizationRules.clockOutReminder.distanceValuePlaceholder'
                    )}
                    register={register}
                    type="number"
                    step="any"
                    error={errors.clockOutReminderDistanceValue?.message}
                    isDisabled={!isEditing}
                    {...fieldEditIconProps}
                  />
                  <Controller
                    name="clockOutReminderDistanceUnit"
                    control={control}
                    render={({ field: { onChange, value } }) => (
                      <div className="relative">
                        <Select
                          label={t(
                            'organizationRules.clockOutReminder.distanceUnitLabel'
                          )}
                          placeholder={t(
                            'organizationRules.clockOutReminder.distanceUnitPlaceholder'
                          )}
                          isDisabled={!isEditing}
                          options={distanceUnitOptions}
                          value={
                            distanceUnitOptions.find(
                              (c) => c.value === value
                            ) || null
                          }
                          onChange={(val) => {
                            const option = Array.isArray(val) ? val[0] : val;
                            onChange(option?.value);
                          }}
                          error={errors.clockOutReminderDistanceUnit?.message}
                        />
                        <SelectFieldEditIcon
                          visible={showFieldEdit}
                          onClick={startEditing}
                          ariaLabel={editButtonLabel}
                        />
                      </div>
                    )}
                  />
                </div>
                <span className="text-xs text-muted-foreground font-normal leading-4 -mt-2">
                  {t('organizationRules.clockOutReminder.distanceHint')}
                </span>

                <InputField
                  label={t('organizationRules.clockOutReminder.hoursLabel')}
                  name="clockOutReminderHours"
                  placeholder={t(
                    'organizationRules.clockOutReminder.hoursPlaceholder'
                  )}
                  register={register}
                  type="number"
                  step="any"
                  error={errors.clockOutReminderHours?.message}
                  isDisabled={!isEditing}
                  {...fieldEditIconProps}
                />
                <span className="text-xs text-muted-foreground font-normal leading-4 -mt-3">
                  {t('organizationRules.clockOutReminder.hoursHint')}
                </span>
              </>
            )}
          </div>

          {isEditing && perm.canEdit && (
            <div className="mt-5 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                title={t('common:buttons.cancel')}
                onClick={handleCancel}
                className="rounded-10px font-semibold!"
              />
              <Button
                type="submit"
                variant="filled"
                title={
                  isUpdating
                    ? t('shared.saving')
                    : t('organizationRules.saveRules')
                }
                isDisabled={isUpdating}
                className="rounded-10px font-semibold!"
              />
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default OrganizationRulesTab;
