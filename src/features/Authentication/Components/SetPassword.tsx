import { useEffect, useMemo, useState } from 'react';

import { useLogin, useSetPassword } from '@api/auth';
import { tokenStorage } from '@api/tokenStorage';
import { summarizeError } from '@api/utils/safeErrorLog';
import Logo from '@components/Header/Components/Logo';
import PrivacyPolicyLink from '@components/PrivacyPolicyLink';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import { setPostAuthLoginPath } from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import { clearAuthSession } from '@features/Authentication/utils';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import PasswordChecker from '@lib/Common/PasswordChecker';
import PasswordField from '@lib/Common/PasswordField';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import {
  createSetPasswordSchema,
  SetPasswordType
} from '@schema/authSchema.i18n';
import clsx from 'clsx';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';

import { claimOfflineStoreForUser } from '@/db';
import { socketTokenBus } from '@/socket/socketTokenBus';

import AuthPrimaryButton from './AuthPrimaryButton';
import AuthSecurityNotice from './AuthSecurityNotice';

const defaultValues = {
  password: '',
  confirmPassword: ''
};

const SetPassword = () => {
  const { token: tokenParam } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');

  const setPasswordSchema = useMemo(
    () => createSetPasswordSchema(tCommon),
    [tCommon]
  );

  const token = tokenParam ? decodeURIComponent(tokenParam) : '';

  const [isLoading, setIsLoading] = useState(true);
  const [isTokenValidated, setIsTokenValidated] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [invitedEmail, setInvitedEmail] = useState<string | null>(null);

  const {
    formState: { errors },
    register,
    handleSubmit,
    watch
  } = useForm<SetPasswordType>({
    mode: 'onChange',
    defaultValues,
    resolver: yupResolver(setPasswordSchema)
  });

  const password = watch('password') || '';
  const confirmPassword = watch('confirmPassword');
  const { mutateAsync: setPassword, isPending: isSetPasswordPending } =
    useSetPassword();
  const { mutateAsync: login, isPending: isLoginPending } = useLogin();

  useEffect(() => {
    const validateToken = async () => {
      if (!token) {
        setIsLoading(false);
        setValidationError(t('setPassword.noToken'));
        return;
      }

      try {
        const axios = (await import('axios')).default;
        const { BASE_URL } = await import('@constant/index');

        const response = await axios.get(
          `${BASE_URL}/api/auth/validate-invite-token`,
          { params: { token } }
        );

        const responseData = response.data.data || response.data;
        const isValid = responseData.isValid === true;

        setIsTokenValidated(isValid);
        const inviteEmail =
          typeof responseData.email === 'string' ? responseData.email : null;
        if (inviteEmail) setInvitedEmail(inviteEmail);

        if (!isValid) {
          setValidationError(t('setPassword.invalidToken'));
        }
      } catch (err: unknown) {
        const errorMessage =
          (err as { response?: { data?: { message?: string } } })?.response
            ?.data?.message || t('setPassword.validationFailed');
        setValidationError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    validateToken();
  }, [token, t]);

  const handleFormSubmit: SubmitHandler<SetPasswordType> = async ({
    password
  }) => {
    if (!token) return;

    try {
      const response = await setPassword({ token, new_password: password });
      const { success } = response as { success?: boolean };
      if (success === true) {
        clearAuthSession();

        const loginEmail = invitedEmail;
        if (!loginEmail) {
          setPostAuthLoginPath(ROUTES.LOGIN.path);
          navigate(ROUTES.PASSWORD_CHANGED.path);
          return;
        }

        try {
          const loginResponse = await login({
            email: loginEmail,
            password
          });
          const { success: loginSuccess, data: loginData } = loginResponse;
          if (loginSuccess && loginData?.token && loginData.user) {
            const {
              user,
              token: accessToken,
              refreshToken,
              permissions
            } = loginData;
            await tokenStorage.setTokens({ accessToken }, 'sessionStorage');
            if (refreshToken) {
              await tokenStorage.setRefreshToken(
                refreshToken,
                'sessionStorage'
              );
            }
            socketTokenBus.emit(accessToken);
            localStorage.setItem('_active_user_id', user.id);
            await claimOfflineStoreForUser(user.id);
            dispatchSetUser({
              ...user,
              token: accessToken,
              refreshToken,
              permissions,
              mustChangePassword: false
            });

            navigate(
              getDefaultRouteByRole(user?.role?.slug?.toUpperCase() ?? '')
            );
            return;
          }
        } catch (loginErr) {
          console.error(
            'Auto-login after set-password failed:',
            summarizeError(loginErr)
          );
        }

        setPostAuthLoginPath(ROUTES.LOGIN.path);
        navigate(ROUTES.PASSWORD_CHANGED.path);
      }
    } catch (err) {
      console.error('Failed to set password:', summarizeError(err));
    }
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col gap-5 items-center">
          <Logo large={true} />
          <p className="text-13px sm:text-sm font-normal leading-5 text-muted-foreground text-center">
            {t('setPassword.validating')}
          </p>
        </div>
      );
    }

    if (!token || !isTokenValidated) {
      const goToForgotPassword = () => {
        setPostAuthLoginPath(ROUTES.LOGIN.path);
        navigate(ROUTES.FORGET_PASSWORD.path, {
          state: { from: ROUTES.LOGIN.path }
        });
      };

      return (
        <div className="flex flex-col gap-5 items-center">
          <Logo large={true} />
          <div className="flex flex-col gap-2.5">
            <p className="text-13px sm:text-sm font-normal leading-5 text-muted-foreground text-center">
              {validationError || t('setPassword.inviteExpired')}
            </p>
            <p className="text-13px sm:text-sm font-normal leading-5 text-muted-foreground text-center">
              {t('setPassword.inviteHelp')}
            </p>
          </div>
          <AuthPrimaryButton
            title={t('setPassword.resetWithEmail')}
            onClick={goToForgotPassword}
            className="w-full rounded-14px"
          />
          <AuthPrimaryButton
            title={t('setPassword.goToLogin')}
            onClick={() => navigate(ROUTES.LOGIN.path)}
            className="w-full rounded-14px"
          />
        </div>
      );
    }

    return (
      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        className="flex flex-col gap-5 items-center"
      >
        <Logo large={true} />
        <div className="flex flex-col gap-2.5 w-full items-center ">
          <h4 className="text-2xl leading-8 sm:text-32px sm:leading-10 font-semibold text-foreground">
            {t('setPassword.title')}
          </h4>
          <p className="text-13px sm:text-sm font-normal leading-5 text-muted-foreground text-center">
            {t('setPassword.subtitle')}
          </p>
        </div>

        <AuthSecurityNotice />

        <div className="flex flex-col gap-5 w-full">
          <PasswordField
            name="password"
            register={register}
            label={t('setPassword.password')}
            placeholder={t('setPassword.passwordPlaceholder')}
            error={errors.password?.message}
          />

          <PasswordField
            name="confirmPassword"
            register={register}
            label={t('setPassword.confirmPassword')}
            placeholder={t('setPassword.confirmPasswordPlaceholder')}
            inputClassName={clsx(
              errors.confirmPassword ? 'border-red-500! focus:outline-0!' : ''
            )}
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
            title={
              isSetPasswordPending || isLoginPending
                ? t('setPassword.setting')
                : t('setPassword.submit')
            }
            isDisabled={isSetPasswordPending || isLoginPending}
            className="w-full rounded-14px"
          />
          <div className="flex items-center justify-center mt-2">
            <Button
              variant="none"
              title={t('setPassword.backToLogin')}
              className="font-medium! text-primary p-0! text-13px! sm:text-sm!"
              onClick={() => navigate(ROUTES.LOGIN.path)}
            />
          </div>
        </div>
      </form>
    );
  };

  return (
    <div className="relative h-screen flex flex-col overflow-y-auto bg-authenticationbg font-Poppins">
      <div className="flex-1 flex items-center justify-center p-5">
        <div className="max-w-full md:max-w-700px w-full border border-solid border-border p-5 md:p-50px m-auto bg-card rounded-14px shadow-sm">
          {renderContent()}
        </div>
      </div>
      <div className="p-5 text-center text-muted-foreground text-xs">
        <p>{t('setPassword.copyright', { year: new Date().getFullYear() })}</p>
        <p className="mt-1">
          <PrivacyPolicyLink className="text-xs text-muted-foreground" />
        </p>
      </div>
    </div>
  );
};

export default SetPassword;
