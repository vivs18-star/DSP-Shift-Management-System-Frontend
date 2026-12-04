import { useEffect, useMemo } from 'react';

import { useForgetPassword } from '@api/auth';
import {
  getPostAuthLoginPath,
  setForgotPasswordEmail,
  setPostAuthLoginPath
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import { yupResolver } from '@hookform/resolvers/yup';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import {
  createForgetPasswordSchema,
  ForgetPasswordType
} from '@schema/authSchema.i18n';
import clsx from 'clsx';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import ForgotPasswordMobileImg from '@/assets/images/auth/forgotPassword_mobileImg.png';

import {
  authMobileFormGapClassName,
  // authMobileInputClassName,
  // authMobileLabelClassName,
  authMobileSectionGapClassName
} from './authMobileStyles';
import AuthPrimaryButton from './AuthPrimaryButton';
import {
  // authDesktopOnlyHeaderClassName,
  // authDesktopSubtitleClassName,
  // authDesktopTitleClassName,
  authPageContainerClassName
} from './authThemeStyles';

const defaultValues = {
  email: ''
};

const ForgetPassword = () => {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const forgetPasswordSchema = useMemo(
    () => createForgetPasswordSchema(tCommon),
    [tCommon]
  );
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const from = (location.state as { from?: string } | null)?.from;
    if (from === ROUTES.LOGIN.path) {
      setPostAuthLoginPath(from);
    }
  }, [location.state]);

  const {
    formState: { errors },
    register,
    handleSubmit
  } = useForm<ForgetPasswordType>({
    mode: 'onChange',
    defaultValues,
    resolver: yupResolver(forgetPasswordSchema)
  });
  const { mutateAsync: forgetPassword, isPending: isSubmitted } =
    useForgetPassword();

  const handleFormSubmit: SubmitHandler<ForgetPasswordType> = async ({
    email
  }) => {
    await forgetPassword({ email });
    setForgotPasswordEmail(email);
    navigate(ROUTES.VERIFICATION_CODE.path, { state: { email } });
  };

  return (
    <div
      className={clsx(
        'w-[472px] max-w-full mx-auto',
        authPageContainerClassName,
        authMobileSectionGapClassName
      )}
    >
      <div className="flex justify-center md:hidden">
        <img
          className="w-[314px] max-w-full"
          src={ForgotPasswordMobileImg}
          alt=""
        />
      </div>
      <div className="flex flex-col gap-2 mb-6">
        <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
          {t('forgotPassword.title')}
        </h4>
        <p
          className={clsx(
            'text-[14px] text-grey500 text-center w-[256px] max-w-full mx-auto'
          )}
        >
          {t('forgotPassword.subtitle')}
        </p>
      </div>
      <div className={clsx('mb-[16px]', authMobileFormGapClassName)}>
        <InputField
          name="email"
          register={register}
          type="email"
          label={t('forgotPassword.email')}
          placeholder={t('forgotPassword.emailPlaceholder')}
          error={errors.email?.message}
          labelClassName="text-[14px] font-medium text-grey500"
          inputClassName="h-[40px]! lg:h-[48px]! border border-grey200! px-[12px]! placeholder:text-grey300! bg-white dark:bg-background dark:border-border! dark:focus:border-dsp-cta!"
        />
      </div>
      <div className="w-[210px] md:w-full mx-auto">
        <AuthPrimaryButton
          type="submit"
          title={t('forgotPassword.sendCode')}
          isDisabled={isSubmitted}
          isLoading={isSubmitted}
          onClick={handleSubmit(handleFormSubmit)}
          variant={'filled'}
        />
      </div>

      <div className="flex items-center justify-center mt-6">
        <button
          className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-grey500 cursor-pointer hover:text-dsp-link"
          onClick={() => navigate(getPostAuthLoginPath() ?? ROUTES.LOGIN.path)}
        >
          <Icon
            name="arrowLeft"
            className="size-[18px] stroke-2 stroke-grey500 group-hover:stroke-dsp-link"
          />
          <span className="inline-block group-hover:underline">
            {t('forgotPassword.backToLogin')}
          </span>
        </button>
      </div>
    </div>
  );
};

export default ForgetPassword;
