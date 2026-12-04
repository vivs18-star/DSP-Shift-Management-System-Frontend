import { useMemo } from 'react';

import { useChangePassword } from '@api/auth';
import Logo from '@components/Header/Components/Logo';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import { yupResolver } from '@hookform/resolvers/yup';
import PasswordChecker from '@lib/Common/PasswordChecker';
import PasswordField from '@lib/Common/PasswordField';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { currentUser } from '@redux/ducks/user';
import {
  createResetPasswordSchema,
  ResetPasswordType
} from '@schema/authSchema.i18n';
import clsx from 'clsx';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import AuthPrimaryButton from './AuthPrimaryButton';
import AuthSecurityNotice from './AuthSecurityNotice';

const defaultValues = {
  password: '',
  confirmPassword: ''
};

const ChangePasswordRequired = () => {
  const navigate = useNavigate();
  const user = useSelector(currentUser);
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');

  const resetPasswordSchema = useMemo(
    () => createResetPasswordSchema(tCommon),
    [tCommon]
  );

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

  const { mutateAsync: changePassword, isPending } = useChangePassword();

  const handleFormSubmit: SubmitHandler<ResetPasswordType> = async ({
    password
  }) => {
    const response = await changePassword({ new_password: password });
    const { success } = response as { success?: boolean };
    if (success === true) {
      dispatchSetUser({ mustChangePassword: false });
      navigate(getDefaultRouteByRole(user?.role?.slug?.toUpperCase() ?? ''));
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className="flex flex-col gap-5 items-center max-w-full md:max-w-700px w-full border border-solid border-border p-4 sm:p-5 md:p-50px m-auto bg-card"
    >
      <Logo large={true} />
      <div className="flex flex-col gap-2.5 w-full items-center">
        <h4 className="text-2xl leading-8 sm:text-32px sm:leading-10 font-semibold text-foreground">
          {t('changePasswordRequired.title')}
        </h4>
        <p className="text-13px sm:text-sm font-normal leading-5 text-muted-foreground text-center">
          {t('changePasswordRequired.subtitle')}
        </p>
      </div>
      <AuthSecurityNotice />

      <div className="flex flex-col gap-5 w-full">
        <PasswordField
          name="password"
          register={register}
          label={t('changePasswordRequired.newPassword')}
          placeholder={t('changePasswordRequired.newPasswordPlaceholder')}
          error={errors.password?.message}
        />
        <PasswordField
          name="confirmPassword"
          register={register}
          label={t('changePasswordRequired.confirmPassword')}
          placeholder={t('changePasswordRequired.confirmPasswordPlaceholder')}
          inputClassName={clsx(
            errors.confirmPassword ? 'border-red-500! focus:outline-0!' : ''
          )}
          error={errors.confirmPassword?.message}
        />
        {password.length > 0 && (
          <PasswordChecker
            password={password}
            confirmPassword={confirmPassword}
            showMatchValidation={confirmPassword.length > 0}
          />
        )}
        <AuthPrimaryButton
          type="submit"
          title={t('changePasswordRequired.updateButton')}
          isDisabled={isPending}
          isLoading={isPending}
          className="w-full rounded-14px"
          onClick={handleSubmit(handleFormSubmit)}
        />
      </div>
    </form>
  );
};

export default ChangePasswordRequired;
