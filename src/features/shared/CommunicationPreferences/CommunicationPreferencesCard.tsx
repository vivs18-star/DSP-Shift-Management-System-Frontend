import { useEffect } from 'react';

import {
  useGetMyProfile,
  useUpdateMyCommunicationPreferences
} from '@api/user';
import { yupResolver } from '@hookform/resolvers/yup';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import clsx from 'clsx';
import { SubmitHandler, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  PREFERRED_COMMUNICATION_METHODS,
  isPreferredCommunicationMethod,
  type PreferredCommunicationMethod
} from '@/constants/preferredCommunicationMethod';
import { showToast } from '@/helper';
import {
  communicationPreferencesSchema,
  type CommunicationPreferencesSchemaType
} from '@/schema/userSchema';

const METHOD_OPTIONS: Record<
  PreferredCommunicationMethod,
  {
    labelKey:
      | 'communication.methods.email'
      | 'communication.methods.text'
      | 'communication.methods.phoneCall';
    icon: IconNameType;
  }
> = {
  email: {
    labelKey: 'communication.methods.email',
    icon: 'mail'
  },
  text: {
    labelKey: 'communication.methods.text',
    icon: 'message'
  },
  phone_call: {
    labelKey: 'communication.methods.phoneCall',
    icon: 'phone'
  }
};

const CommunicationPreferencesCard = () => {
  const { t } = useTranslation('profile');
  const { data: profile, isLoading: isProfileLoading } = useGetMyProfile();
  const { mutateAsync, isPending: isSaving } =
    useUpdateMyCommunicationPreferences();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isDirty }
  } = useForm<CommunicationPreferencesSchemaType>({
    resolver: yupResolver(
      communicationPreferencesSchema
    ) as Resolver<CommunicationPreferencesSchemaType>,
    defaultValues: {
      preferredCommunicationMethod: 'email',
      email: '',
      phone: ''
    }
  });

  const selectedMethod = watch('preferredCommunicationMethod');
  const hasStoredPreference = isPreferredCommunicationMethod(
    profile?.preferredCommunicationMethod
  );
  const canSave = isDirty || !hasStoredPreference;

  useEffect(() => {
    if (!profile) {
      return;
    }

    const method = isPreferredCommunicationMethod(
      profile.preferredCommunicationMethod
    )
      ? profile.preferredCommunicationMethod
      : 'email';

    reset({
      preferredCommunicationMethod: method,
      email: profile.email ?? '',
      phone: profile.phone ?? ''
    });
  }, [profile, reset]);

  const onSubmit: SubmitHandler<CommunicationPreferencesSchemaType> = async (
    values
  ) => {
    try {
      const payload =
        values.preferredCommunicationMethod === 'email'
          ? {
              preferredCommunicationMethod: values.preferredCommunicationMethod,
              email: values.email?.trim()
            }
          : {
              preferredCommunicationMethod: values.preferredCommunicationMethod,
              phone: values.phone?.trim()
            };

      await mutateAsync(payload);
      showToast(t('communication.saved'), 'SUCCESS');
    } catch {
      showToast(t('communication.saveError'), 'ERROR');
    }
  };

  return (
    <div className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
      <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
        <h3 className="text-[18px] font-semibold text-grey500">
          {t('communication.cardTitle')}
        </h3>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex items-start gap-3">
          <Icon
            name="mail"
            strokeWidth="1"
            className="size-[34px] border border-mediumDarkBorder rounded-md p-1.5 stroke-primary dark:stroke-base100 dark:border-border dark:bg-base500"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-grey500">
              {t('communication.title')}
            </p>
            <p className="block text-xs text-grey500 mt-0.5 text-left">
              {t('communication.description')}
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label={t('communication.title')}
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {PREFERRED_COMMUNICATION_METHODS.map((method) => {
            const isSelected = selectedMethod === method;
            const option = METHOD_OPTIONS[method];
            return (
              <button
                key={method}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isProfileLoading || isSaving}
                onClick={() => {
                  setValue('preferredCommunicationMethod', method, {
                    shouldDirty: true,
                    shouldValidate: true
                  });
                }}
                className={clsx(
                  'min-h-12 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-primary disabled:cursor-wait disabled:opacity-60',
                  'inline-flex items-center justify-center gap-2',
                  isSelected
                    ? 'border-primary bg-primary/5 text-primary dark:bg-base500'
                    : 'border-mediumDarkBorder bg-white text-grey500 hover:bg-grey100 dark:border-base200 dark:bg-base400'
                )}
              >
                <Icon
                  name={option.icon}
                  strokeWidth="1.5"
                  className={clsx(
                    'size-4 shrink-0',
                    isSelected
                      ? 'stroke-primary dark:stroke-base100'
                      : 'stroke-grey500'
                  )}
                />
                <span>{t(option.labelKey)}</span>
              </button>
            );
          })}
        </div>
        {errors.preferredCommunicationMethod?.message ? (
          <p className="text-xs text-error600">
            {errors.preferredCommunicationMethod.message}
          </p>
        ) : null}

        {selectedMethod === 'email' ? (
          <div>
            <label className="fieldLabelRG" htmlFor="communication-email">
              {t('communication.emailLabel')}
            </label>
            <input
              id="communication-email"
              type="email"
              autoComplete="email"
              disabled={isProfileLoading || isSaving}
              className="inputRG"
              placeholder={t('communication.emailPlaceholder')}
              {...register('email')}
            />
            {errors.email?.message ? (
              <p className="mt-1 text-xs text-error600">
                {errors.email.message}
              </p>
            ) : null}
          </div>
        ) : (
          <div>
            <label className="fieldLabelRG" htmlFor="communication-phone">
              {t('communication.phoneLabel')}
            </label>
            <div className="phoneFieldRG">
              <span className="phoneFlagRG">
                <span aria-hidden>🇺🇸</span>
              </span>
              <input
                id="communication-phone"
                type="text"
                autoComplete="tel"
                disabled={isProfileLoading || isSaving}
                className="inputRG"
                placeholder={t('communication.phonePlaceholder')}
                {...register('phone')}
              />
            </div>
            {errors.phone?.message ? (
              <p className="mt-1 text-xs text-error600">
                {errors.phone.message}
              </p>
            ) : null}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isProfileLoading || isSaving || !canSave}
            className="h-[38px] cursor-pointer px-[14px] text-[12px] font-medium border border-success700 rounded-[6px] flex items-center justify-center bg-success700 text-[#ffffff] md:h-[42px] md:min-w-[120px] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? t('communication.saving') : t('communication.save')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CommunicationPreferencesCard;
