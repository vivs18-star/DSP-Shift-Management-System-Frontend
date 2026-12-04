import { useEffect, useMemo } from 'react';

import { useResetPassword } from '@api/auth';
import { ROUTES } from '@constant/routesPath';
import { yupResolver } from '@hookform/resolvers/yup';
import PasswordChecker from '@lib/Common/PasswordChecker';
import PasswordField from '@lib/Common/PasswordField';
import {
  createResetPasswordSchema,
  ResetPasswordType
} from '@schema/authSchema.i18n';
import clsx from 'clsx';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

// import {
//   authMobileFormGapClassName,
//   authMobileInputClassName,
//   authMobileLabelClassName,
//   authMobileSectionGapClassName
// } from './authMobileStyles';
import ResetPasswordMobileImg from '@/assets/images/auth/resetPassword_mobileImg.png';

import AuthPrimaryButton from './AuthPrimaryButton';
// import {
//   authDesktopOnlyHeaderClassName,
//   authDesktopSubtitleClassName,
//   authDesktopTitleClassName,
//   authPageContainerClassName
// } from './authThemeStyles';

const defaultValues = {
  password: '',
  confirmPassword: ''
};

const ResetPassword = () => {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const resetPasswordSchema = useMemo(
    () => createResetPasswordSchema(tCommon),
    [tCommon]
  );
  const navigate = useNavigate();
  const location = useLocation();
  const token = (location.state as { token?: string } | null)?.token;

  useEffect(() => {
    if (!token) {
      navigate(ROUTES.FORGET_PASSWORD.path);
    }
  }, [token, navigate]);

  const {
    formState: { errors },
    register,
    handleSubmit,
    watch
  } = useForm<ResetPasswordType>({
    mode: 'onChange',
    defaultValues,
    resolver: yupResolver(resetPasswordSchema)
  });

  const password = watch('password') || '';
  const confirmPassword = watch('confirmPassword');

  const { mutateAsync: resetPassword, isPending: isRestorePending } =
    useResetPassword();

  const handleFormSubmit: SubmitHandler<ResetPasswordType> = async ({
    password
  }) => {
    if (!token) return;
    const response = await resetPassword({ token, new_password: password });
    const { success } = response as { success?: boolean };
    if (success === true) {
      navigate(ROUTES.PASSWORD_CHANGED.path);
    }
  };

  if (!token) {
    return null;
  }

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className={clsx(
        'w-[472px] max-w-full'
        // authPageContainerClassName,
        // authMobileSectionGapClassName
      )}
    >
      <div className="flex justify-center md:hidden">
        <img
          className="w-[314px] max-w-full"
          src={ResetPasswordMobileImg}
          alt=""
        />
      </div>
      <div className="flex w-full flex-col items-center gap-2 mb-6">
        <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
          {t('resetPassword.title')}
        </h4>
        <p className="text-[14px] text-grey500 text-center">
          {t('resetPassword.subtitle')}
        </p>
      </div>

      <div className={clsx('flex w-full flex-col gap-5 mb-6')}>
        <PasswordField
          name="password"
          register={register}
          label={t('resetPassword.newPassword')}
          placeholder={t('resetPassword.newPasswordPlaceholder')}
          error={errors.password?.message}
          labelClassName="text-[14px] font-medium text-grey500"
          inputClassName="h-[40px]! lg:h-[48px]! border border-grey200! px-[12px]! placeholder:text-grey300! dark:bg-background dark:border-border! dark:focus:border-dsp-cta!"
        />

        <PasswordField
          name="confirmPassword"
          register={register}
          label={t('resetPassword.confirmPassword')}
          placeholder={t('resetPassword.confirmPasswordPlaceholder')}
          inputClassName={clsx(
            'h-[40px]! lg:h-[48px]! border border-grey200! px-[12px]! placeholder:text-grey300! dark:bg-background dark:border-border! dark:focus:border-dsp-cta!',
            // authMobileInputClassName,
            errors.confirmPassword ? 'border-red-500! focus:outline-0!' : ''
          )}
          labelClassName="text-[14px] font-medium text-grey500"
        />
        {password.length > 0 && (
          <PasswordChecker
            password={password}
            confirmPassword={confirmPassword}
            showMatchValidation={confirmPassword.length > 0}
          />
        )}
      </div>
      <AuthPrimaryButton
        type="submit"
        title={
          isRestorePending
            ? t('resetPassword.resetting')
            : t('resetPassword.resetButton')
        }
        isDisabled={isRestorePending}
        isLoading={isRestorePending}
        onClick={handleSubmit(handleFormSubmit)}
        variant={'filled'}
      />
    </form>
  );
};

export default ResetPassword;
