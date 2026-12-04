import { useMemo } from 'react';

import { getStartOfToday } from '@helper/dateUtils';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import moment from 'moment';
import {
  Controller,
  type Control,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormRegister
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { DspGenderFormValue } from '../dspGenderForm';

export { DSP_GENDER_VALUES, type DspGenderValue } from '../dspGenderForm';

export type WithDspDemographicFields = FieldValues & {
  /** Form / yup values are strings; normalized to {@link DspGenderFormValue} on submit. */
  gender?: string;
  dateOfBirth?: string;
};

type Props<T extends WithDspDemographicFields> = {
  control: Control<T>;
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  portalRootId?: string;
  /** When true, gender and date of birth are required (DSP create/edit). */
  required?: boolean;
};

const parseDateOfBirthValue = (
  value: string | null | undefined
): Date | null => {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  const iso = /^\d{4}-\d{2}-\d{2}/.test(trimmed)
    ? trimmed.slice(0, 10)
    : trimmed;
  const parsed = moment(iso, 'YYYY-MM-DD', true);
  return parsed.isValid() ? parsed.toDate() : null;
};

const formatDateOfBirthValue = (date: Date | string): string =>
  moment(date).format('YYYY-MM-DD');

const DspDemographicFields = <T extends WithDspDemographicFields>({
  control,
  errors,
  portalRootId,
  required = false
}: Props<T>) => {
  const { t } = useTranslation('users');

  const maxDobDate = useMemo(() => getStartOfToday(), []);

  const genderOptions = useMemo(() => {
    const options: OptionTypeGlobal[] = [
      { label: t('filters.genderMale'), value: 'MALE' },
      { label: t('filters.genderFemale'), value: 'FEMALE' },
      { label: t('filters.genderOther'), value: 'OTHER' }
    ];
    if (!required) {
      return [{ label: t('form.genderPlaceholder'), value: '' }, ...options];
    }
    return options;
  }, [required, t]);

  const genderName = 'gender' as Path<T>;
  const dateOfBirthName = 'dateOfBirth' as Path<T>;

  return (
    <>
      <Controller
        name={genderName}
        control={control}
        render={({ field }) => (
          <Select
            label={t('form.gender')}
            placeholder={t('form.genderPlaceholder')}
            isRequired={required}
            options={genderOptions}
            value={
              field.value
                ? (genderOptions.find((opt) => opt.value === field.value) ??
                  null)
                : null
            }
            onChange={(val) => {
              const option = val as OptionTypeGlobal | null;
              field.onChange((option?.value ?? '') as DspGenderFormValue);
            }}
            error={errors.gender?.message as string | undefined}
            isClearable={!required}
            portalRootId={portalRootId}
          />
        )}
      />
      <Controller
        name={dateOfBirthName}
        control={control}
        render={({ field }) => (
          <CustomDatePicker
            label={t('form.dateOfBirth')}
            labelClassName="fieldLabelRG mb-[5px]! text-grey500! text-[12px]! font-medium! md:font-semibold! leading-none!"
            selected={parseDateOfBirthValue(field.value as string | undefined)}
            onChange={(date) => {
              if (!date) {
                field.onChange('');
                return;
              }
              field.onChange(formatDateOfBirthValue(date));
            }}
            placeholderText={t('form.dateOfBirthPlaceholder')}
            dateFormat="MM/dd/yyyy"
            maxDate={maxDobDate}
            maxAge={120}
            isRequired={required}
            error={errors.dateOfBirth?.message as string | undefined}
            showIcon
            preferOpenBelow
            scrollIntoViewOnOpen
            portalRootId={portalRootId}
          />
        )}
      />
    </>
  );
};

export default DspDemographicFields;
