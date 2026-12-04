import { useEffect, useMemo } from 'react';

import {
  useGetOrganizationSettings,
  useUpdateOrganizationSettings
} from '@api/organization';
import { yupResolver } from '@hookform/resolvers/yup';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import { toast } from '@lib/Common/Toast/toast';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';

import type { OrganizationData } from '@api/repositories/organization';

type FamilyPortalSettingsForm = {
  familyCurrentShiftNotesVisible: boolean;
  familyPreviousShiftNotesVisible: boolean;
};

const FamilyPortalTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: settingsDataRaw } = useGetOrganizationSettings();
  const settingsData = settingsDataRaw as OrganizationData | undefined;
  const { mutate: updateSettings, isPending: isUpdating } =
    useUpdateOrganizationSettings();

  const familyPortalSchema = useMemo(
    () =>
      yup.object({
        familyCurrentShiftNotesVisible: yup.boolean().defined(),
        familyPreviousShiftNotesVisible: yup
          .boolean()
          .defined()
          .test(
            'atLeastOneShiftNotesSection',
            t('familyPortal.errors.atLeastOneRequired'),
            function atLeastOneShiftNotesSection() {
              const parent = this.parent as FamilyPortalSettingsForm;
              return (
                parent.familyCurrentShiftNotesVisible ||
                parent.familyPreviousShiftNotesVisible
              );
            }
          )
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    trigger,
    formState: { errors }
  } = useForm<FamilyPortalSettingsForm>({
    mode: 'onChange',
    defaultValues: {
      familyCurrentShiftNotesVisible: true,
      familyPreviousShiftNotesVisible: true
    },
    resolver: yupResolver(familyPortalSchema)
  });

  useEffect(() => {
    if (settingsData) {
      reset({
        familyCurrentShiftNotesVisible:
          settingsData.familyCurrentShiftNotesVisible ?? true,
        familyPreviousShiftNotesVisible:
          settingsData.familyPreviousShiftNotesVisible ?? true
      });
    }
  }, [settingsData, reset]);

  const onSubmit = (data: FamilyPortalSettingsForm) => {
    updateSettings(
      {
        familyCurrentShiftNotesVisible: data.familyCurrentShiftNotesVisible,
        familyPreviousShiftNotesVisible: data.familyPreviousShiftNotesVisible
      },
      {
        onSuccess: () => {
          toast.success(t('familyPortal.toast.saved'));
        },
        onError: () => {
          toast.error(t('familyPortal.toast.saveFailed'));
        }
      }
    );
  };

  // const onInvalid = () => {
  //   toast.error(t('familyPortal.errors.atLeastOneRequired'));
  // };

  const atLeastOneError = errors.familyPreviousShiftNotesVisible?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <p className="text-sm text-Graylight leading-5">
        {t('familyPortal.description')}
      </p>

      <div className="flex flex-col gap-4">
        <Controller
          name="familyCurrentShiftNotesVisible"
          control={control}
          render={({ field: { onChange, value } }) => (
            <CheckboxField
              id="family-current-shift-notes-visible"
              label={t('familyPortal.currentShiftNotesLabel')}
              isChecked={value}
              onChange={(e) => {
                onChange(e.target.checked);
                void trigger();
              }}
              isDisabled={!perm.canEdit}
            />
          )}
        />

        <Controller
          name="familyPreviousShiftNotesVisible"
          control={control}
          render={({ field: { onChange, value } }) => (
            <CheckboxField
              id="family-previous-shift-notes-visible"
              label={t('familyPortal.previousShiftNotesLabel')}
              isChecked={value}
              onChange={(e) => {
                onChange(e.target.checked);
                void trigger();
              }}
              isDisabled={!perm.canEdit}
            />
          )}
        />
      </div>

      {atLeastOneError ? (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {atLeastOneError}
        </p>
      ) : null}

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

export default FamilyPortalTab;
