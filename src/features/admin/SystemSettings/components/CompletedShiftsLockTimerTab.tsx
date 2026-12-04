import { useEffect, useMemo } from 'react';

import {
  useGetOrganizationSettings,
  useUpdateOrganizationSettings
} from '@api/organization';
import { COMPLETED_SHIFTS_LOCK_UNITS } from '@constant/index';
import { yupResolver } from '@hookform/resolvers/yup';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Select, { SelectOption } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import {
  CompletedShiftsLockSchema,
  CompletedShiftsLockSchemaType
} from '@schema/completedShiftsLockSchema';
import { Controller, SubmitHandler, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { OrganizationData } from '@api/repositories/organization';

const CompletedShiftsLockTimerTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: settingsDataRaw } = useGetOrganizationSettings();
  const settingsData = settingsDataRaw as OrganizationData | undefined;
  const { mutate: updateSettings, isPending: isUpdating } =
    useUpdateOrganizationSettings();

  const unitOptions = useMemo<SelectOption[]>(
    () =>
      COMPLETED_SHIFTS_LOCK_UNITS.map((option) => ({
        value: option.value,
        label: t(`completedShiftsLockTimer.units.${option.value}`)
      })),
    [t]
  );

  const {
    control,
    handleSubmit,
    register,
    reset,
    formState: { errors }
  } = useForm<CompletedShiftsLockSchemaType>({
    mode: 'onChange',
    defaultValues: {
      completedShiftsLockValue: undefined,
      completedShiftsLockUnit: 'HOURS'
    },
    resolver: yupResolver(CompletedShiftsLockSchema)
  });

  useEffect(() => {
    if (settingsData) {
      reset({
        completedShiftsLockValue:
          settingsData.completedShiftsLockValue ?? undefined,
        completedShiftsLockUnit: settingsData.completedShiftsLockUnit ?? 'HOURS'
      });
    }
  }, [settingsData, reset]);

  const onSubmit: SubmitHandler<CompletedShiftsLockSchemaType> = (data) => {
    updateSettings(
      {
        completedShiftsLockValue: data.completedShiftsLockValue,
        completedShiftsLockUnit: data.completedShiftsLockUnit
      },
      {
        onSuccess: () => {
          toast.success(t('completedShiftsLockTimer.toast.saved'));
        },
        onError: () => {
          toast.error(t('completedShiftsLockTimer.toast.saveFailed'));
        }
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <p className="text-sm text-Graylight leading-5">
        {t('completedShiftsLockTimer.description')}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-2xl">
        <InputField
          label={t('completedShiftsLockTimer.lockTimerValueLabel')}
          name="completedShiftsLockValue"
          placeholder={t('completedShiftsLockTimer.lockTimerValuePlaceholder')}
          register={register}
          type="number"
          isRequired
          error={errors.completedShiftsLockValue?.message}
          isDisabled={!perm.canEdit}
        />
        <Controller
          name="completedShiftsLockUnit"
          control={control}
          render={({ field: { onChange, value } }) => (
            <Select
              label={t('completedShiftsLockTimer.unitLabel')}
              placeholder={t('completedShiftsLockTimer.unitPlaceholder')}
              isRequired
              isDisabled={!perm.canEdit}
              options={unitOptions}
              value={unitOptions.find((o) => o.value === value) || null}
              onChange={(val) => {
                const option = Array.isArray(val) ? val[0] : val;
                onChange(option?.value ?? 'HOURS');
              }}
              error={errors.completedShiftsLockUnit?.message}
            />
          )}
        />
      </div>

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

export default CompletedShiftsLockTimerTab;
