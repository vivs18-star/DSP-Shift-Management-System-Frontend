import { useEffect } from 'react';

import {
  useGetOrganizationSettings,
  useUpdateOrganizationSettings
} from '@api/organization';
import { yupResolver } from '@hookform/resolvers/yup';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import { toast } from '@lib/Common/Toast/toast';
import {
  CarePlanRenewalSchema,
  CarePlanRenewalSchemaType
} from '@schema/carePlanRenewalSchema';
import { Controller, Resolver, SubmitHandler, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useCarePlanRenewalScheduleHint } from '../hooks/useCarePlanRenewalScheduleHint';

import type { OrganizationData } from '@api/repositories/organization';

const buildSettingsPayload = (
  settingsData: OrganizationData | undefined,
  renewal: CarePlanRenewalSchemaType
) => ({
  geofenceTolerance: settingsData?.geofenceTolerance ?? 328.084,
  geofenceToleranceUnit: settingsData?.geofenceToleranceUnit ?? 'FEET',
  dataRetention: settingsData?.dataRetention ?? 7,
  clockOutReminderDistanceValue:
    settingsData?.clockOutReminderDistanceValue ?? 0.5,
  clockOutReminderDistanceUnit:
    settingsData?.clockOutReminderDistanceUnit ?? 'MILES',
  clockOutReminderHours: settingsData?.clockOutReminderHours ?? 8,
  completedShiftsLockValue: settingsData?.completedShiftsLockValue ?? null,
  completedShiftsLockUnit: settingsData?.completedShiftsLockUnit ?? null,
  mileageLowBalanceThreshold: settingsData?.mileageLowBalanceThreshold ?? 10,
  carePlanRenewalEnabled: renewal.carePlanRenewalEnabled,
  carePlanRenewalDays:
    renewal.carePlanRenewalDays ?? settingsData?.carePlanRenewalDays ?? null,
  carePlanRenewalCheckTime: renewal.carePlanRenewalEnabled
    ? renewal.carePlanRenewalCheckTime
    : (settingsData?.carePlanRenewalCheckTime ?? null)
});

const CarePlanRenewalTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: settingsDataRaw, dataUpdatedAt } = useGetOrganizationSettings();
  const settingsData = settingsDataRaw as OrganizationData | undefined;
  const { mutate: updateSettings, isPending: isUpdating } =
    useUpdateOrganizationSettings();

  const {
    control,
    handleSubmit,
    register,
    reset,
    watch,
    formState: { errors }
  } = useForm<CarePlanRenewalSchemaType>({
    mode: 'onChange',
    defaultValues: {
      carePlanRenewalEnabled: false,
      carePlanRenewalDays: 365,
      carePlanRenewalCheckTime: '09:00'
    },
    resolver: yupResolver(
      CarePlanRenewalSchema
    ) as Resolver<CarePlanRenewalSchemaType>
  });

  const renewalEnabled = watch('carePlanRenewalEnabled');
  const checkTime = watch('carePlanRenewalCheckTime');

  const scheduleInfo = useCarePlanRenewalScheduleHint(
    checkTime,
    settingsData?.serverTimeMeta,
    dataUpdatedAt
  );

  useEffect(() => {
    if (settingsData) {
      reset({
        carePlanRenewalEnabled: settingsData.carePlanRenewalEnabled ?? false,
        carePlanRenewalDays: settingsData.carePlanRenewalDays ?? 365,
        carePlanRenewalCheckTime:
          settingsData.carePlanRenewalCheckTime ?? '09:00'
      });
    }
  }, [settingsData, reset]);

  const onSubmit: SubmitHandler<CarePlanRenewalSchemaType> = (data) => {
    const normalized: CarePlanRenewalSchemaType = {
      ...data,
      carePlanRenewalCheckTime: data.carePlanRenewalCheckTime
        ? data.carePlanRenewalCheckTime.slice(0, 5)
        : data.carePlanRenewalCheckTime
    };
    updateSettings(buildSettingsPayload(settingsData, normalized), {
      onSuccess: () => {
        toast.success(t('carePlanRenewal.toast.saved'));
      },
      onError: () => {
        toast.error(t('carePlanRenewal.toast.saveFailed'));
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <p className="text-sm text-Graylight leading-5">
        {t('carePlanRenewal.description')}
      </p>

      <Controller
        name="carePlanRenewalEnabled"
        control={control}
        render={({ field: { onChange, value } }) => (
          <CheckboxField
            id="care-plan-renewal-enabled"
            label={t('carePlanRenewal.enableLabel')}
            isChecked={value}
            onChange={(e) => onChange(e.target.checked)}
            isDisabled={!perm.canEdit}
          />
        )}
      />

      <div className="max-w-md">
        <InputField
          label={t('carePlanRenewal.renewalPeriodLabel')}
          name="carePlanRenewalDays"
          placeholder={t('carePlanRenewal.renewalPeriodPlaceholder')}
          register={register}
          type="number"
          isRequired={renewalEnabled}
          error={errors.carePlanRenewalDays?.message}
          isDisabled={!perm.canEdit}
        />
      </div>

      {renewalEnabled && (
        <div className="max-w-md">
          <InputField
            label={t('carePlanRenewal.dailyCheckTimeLabel')}
            name="carePlanRenewalCheckTime"
            placeholder={t('carePlanRenewal.dailyCheckTimePlaceholder')}
            register={register}
            type="time"
            isRequired
            error={errors.carePlanRenewalCheckTime?.message}
            isDisabled={!perm.canEdit}
          />
          {scheduleInfo && (
            <div className="mt-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-5 text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">
                  {t('carePlanRenewal.serverTimeNow')}
                </span>{' '}
                {scheduleInfo.serverNowLabel}
              </p>
              <p className="mt-0.5">{scheduleInfo.scheduleHint}</p>
            </div>
          )}
        </div>
      )}

      {perm.canEdit && (
        <Button
          type="submit"
          variant="filled"
          title={isUpdating ? t('shared.saving') : t('common:buttons.save')}
          isDisabled={isUpdating}
          className="w-full sm:w-auto rounded-10px font-semibold! px-8!"
          parentClassName="flex justify-end"
        />
      )}
    </form>
  );
};

export default CarePlanRenewalTab;
