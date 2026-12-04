import {
  BaseSyntheticEvent,
  Dispatch,
  SetStateAction,
  useEffect,
  useMemo,
  useState
} from 'react';

import { useLogin } from '@api/auth';
import { queryClient } from '@api/QueryProvider';
import { StorageType, tokenStorage } from '@api/tokenStorage';
import PrivacyPolicyLink from '@components/PrivacyPolicyLink';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import {
  setForgotPasswordEmail,
  setLoginOtpChallenge,
  setPostAuthLoginPath
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import PasswordField from '@lib/Common/PasswordField';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { currentUser } from '@redux/ducks/user';
import { consumeSafePostLoginRedirect } from '@router/utils/postLoginRoute';
import { LoginSchemaType, createLoginSchema } from '@schema/authSchema.i18n';
import { AxiosError } from 'axios';
import clsx from 'clsx';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

// import AppleIcon from '@/assets/images/auth/icons/apple-icon.png';
// import GoogleIcon from '@/assets/images/auth/icons/google-icon.png';
import AppleIcon from '@/assets/images/auth/icons/appleLogo.svg';
import AppleIconWhite from '@/assets/images/auth/icons/appleLogoWhite.png';
import GoogleIcon from '@/assets/images/auth/icons/googleLogo.svg';
import GoogleIconWhite from '@/assets/images/auth/icons/googleLogoWhite.png';
import { claimOfflineStoreForUser } from '@/db';
import { socketTokenBus } from '@/socket/socketTokenBus';

import {
  LOGIN_REFUSED_FALLBACK_MESSAGE,
  getLoginFailureMessage,
  getSignInRefusalMessage
} from '../utils/loginFailureMessage';

import {
  authCheckboxClassName,
  authLightModeImageIconClassName,
  authMobileDividerClassName,
  authMobileSecondaryTextClassName,
  authMobileSecurityBoxClassName,
  authMobileSocialButtonClassName
} from './authMobileStyles';
import AuthPrimaryButton from './AuthPrimaryButton';

const defaultValues = {
  email: '',
  password: '',
  rememberMe: false
};

const SocialComingSoonButton = ({
  provider
}: {
  provider: 'Google' | 'Apple';
}) => {
  const { t } = useTranslation('auth');
  const iconSrc = provider === 'Google' ? GoogleIcon : AppleIcon;
  const iconSrcDark = provider === 'Google' ? GoogleIconWhite : AppleIconWhite;

  return (
    <button
      type="button"
      disabled
      className={clsx(
        'flex items-center justify-center relative gap-[8px] h-[45px] rounded-[8px] border border-grey200 px-2 py-1 text-[14px] text-grey500 cursor-pointer dark:bg-background dark:border-transparent hover:bg-grey100 w-[52px] md:w-full dark:md:border-border dark:hover:bg-base500',
        authMobileSocialButtonClassName
      )}
    >
      <img
        src={iconSrc}
        alt=""
        aria-hidden
        className={clsx(
          'shrink-0 size-[22px] dark:hidden',
          authLightModeImageIconClassName
        )}
      />
      <img
        src={iconSrcDark}
        alt=""
        aria-hidden
        className={clsx(
          'shrink-0 size-[22px] hidden dark:inline-flex',
          authLightModeImageIconClassName
        )}
      />

      <span className="hidden md:inline-block">
        {t('login.continueWith', { provider })}
      </span>
      <span className="absolute -right-2 -top-2 rounded-full bg-dsp-link px-2 py-0.5 text-10px font-semibold uppercase tracking-wide text-white shadow-md shadow-dsp-link/20 hidden md:block">
        {t('login.comingSoon')}
      </span>
    </button>
  );
};

const LoginForm = ({
  setIsVerifying,
  className
}: {
  setIsVerifying: Dispatch<SetStateAction<boolean>>;
  className?: string;
}) => {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const loginSchema = useMemo(() => createLoginSchema(tCommon), [tCommon]);
  const navigate = useNavigate();
  const sessionUser = useSelector(currentUser);
  const [isPasswordResetRequiredOpen, setIsPasswordResetRequiredOpen] =
    useState(false);
  const [passwordResetEmail, setPasswordResetEmail] = useState('');
  const {
    formState: { errors },
    handleSubmit,
    register,
    control
  } = useForm<LoginSchemaType>({
    mode: 'onChange',
    defaultValues: defaultValues,
    resolver: yupResolver(loginSchema)
  });
  const { mutateAsync: login, isPending: isLoginPending } = useLogin({
    // Refusals are shown inline under the form (see `signInError`), so the
    // hook's own error toast is not wanted here.
    onError: () => undefined
  });
  // The last sign-in refusal; stays until the next attempt is submitted.
  const [signInError, setSignInError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoginPending) {
      setIsVerifying(true);
    } else {
      setIsVerifying(false);
    }
  }, [isLoginPending]);

  useEffect(() => {
    if (!(sessionUser.token && sessionUser.id)) return;
    const pendingRedirect = consumeSafePostLoginRedirect(
      sessionUser.role?.slug
    );
    if (pendingRedirect) {
      navigate(pendingRedirect, { replace: true });
    }
  }, [sessionUser.token, sessionUser.id, sessionUser.role?.slug, navigate]);

  const handleFormSubmit: SubmitHandler<LoginSchemaType> = async (
    credentials
  ) => {
    const payload = {
      email: credentials.email,
      password: credentials.password
    };

    // Failures of the request itself are shown inline from the catch below;
    // this flag tells those apart from failures after the API answered.
    setSignInError(null);
    let loginAnswered = false;
    try {
      const response = await login(payload);
      loginAnswered = true;
      const { success, data, message } = response;
      if (!success) {
        setSignInError(message || LOGIN_REFUSED_FALLBACK_MESSAGE);
        return;
      }
      if (!data) {
        setSignInError(getLoginFailureMessage());
        return;
      }
      if (data.requiresOtp && data.challengeId) {
        setLoginOtpChallenge(data.challengeId, credentials.rememberMe);
        setPostAuthLoginPath(ROUTES.LOGIN.path);
        navigate(ROUTES.VERIFICATION_CODE.path, {
          state: { mode: 'login-otp' }
        });
        return;
      }

      const { user, token, refreshToken, permissions } = data;
      if (!token || !user) {
        setSignInError(getLoginFailureMessage());
        return;
      }

      const mustChangePassword = Boolean(
        (user as { mustChangePassword?: boolean }).mustChangePassword
      );
      if (mustChangePassword) {
        tokenStorage.clearTokens();
        queryClient.clear();
        setPasswordResetEmail(credentials.email);
        setForgotPasswordEmail(credentials.email);
        setPostAuthLoginPath(ROUTES.LOGIN.path);
        setIsPasswordResetRequiredOpen(true);
        return;
      }

      const storageType: StorageType = credentials.rememberMe
        ? 'localStorage'
        : 'sessionStorage';

      tokenStorage.clearTokens();
      queryClient.clear();
      await tokenStorage.setTokens({ accessToken: token }, storageType);
      if (refreshToken)
        await tokenStorage.setRefreshToken(refreshToken, storageType);
      socketTokenBus.emit(token);
      localStorage.setItem('_active_user_id', user.id);
      await claimOfflineStoreForUser(user.id);
      dispatchSetUser({
        ...user,
        token,
        refreshToken,
        permissions,
        mustChangePassword: false
      });
      const roleSlug = user?.role?.slug?.toUpperCase() ?? '';
      navigate(
        consumeSafePostLoginRedirect(roleSlug) ??
          getDefaultRouteByRole(roleSlug)
      );
    } catch (error) {
      setIsVerifying(false);

      const axiosError = error as AxiosError<{ message?: string }>;
      if (
        axiosError.response?.status === 403 &&
        axiosError.response?.data?.message === 'Password change required'
      ) {
        tokenStorage.clearTokens();
        queryClient.clear();
        setPasswordResetEmail(credentials.email);
        setForgotPasswordEmail(credentials.email);
        setPostAuthLoginPath(ROUTES.LOGIN.path);
        setIsPasswordResetRequiredOpen(true);
        return;
      }

      if (loginAnswered) {
        // Sign-in broke after the API answered (token storage, offline-store
        // claim, socket wiring): drop the half-written session and tell the user.
        console.error('[Login] Sign-in failed after the API answered', error);
        tokenStorage.clearTokens();
        setSignInError(getLoginFailureMessage(error));
        return;
      }

      // The API refused the sign-in (wrong or made-up credentials, rate
      // limit) or could not be reached: say so above the form, keeping what
      // was typed so the user can correct it and try again.
      setSignInError(getSignInRefusalMessage(error));
    }
  };

  // Every submit attempt clears the last refusal first, including attempts
  // that client-side validation stops (e.g. an empty email), so an old
  // server message never sits next to a new field error.
  const submitLogin = (event?: BaseSyntheticEvent) => {
    setSignInError(null);
    return handleSubmit(handleFormSubmit)(event);
  };

  const goToForgotPassword = () => {
    if (passwordResetEmail) {
      setForgotPasswordEmail(passwordResetEmail);
    }
    setPostAuthLoginPath(ROUTES.LOGIN.path);
    setIsPasswordResetRequiredOpen(false);
    navigate(ROUTES.FORGET_PASSWORD.path);
  };

  return (
    <>
      <form
        onSubmit={submitLogin}
        className={clsx('w-[472px] max-w-full', className)}
      >
        <div className="w-full mb-[60px] text-left md:mb-6 md:text-center">
          <h4 className="text-[32px] leading-[40px] md:text-[26px] md:leading-[32px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-left md:text-center mb-2 w-[220px] max-w-full md:w-full">
            <span className="inline-block text-brand400 dark:text-[#ffffff] md:text-grey500 dark:md:text-grey500">
              {t('login.dspTitle')}
            </span>
          </h4>
          <p className="text-[14px] text-grey500 text-left md:text-center">
            {t('login.dspSubtitle')}
          </p>
        </div>
        {signInError && (
          <div
            role="alert"
            data-testid="login-error"
            className="mb-5 rounded-[8px] border border-red-300 bg-red-50 px-3 py-2.5 text-left text-[14px] text-red-700 dark:border-red-500/50 dark:bg-red-500/10 dark:text-red-300"
          >
            {signInError}
          </div>
        )}
        <div className="flex w-full flex-col gap-5 mb-6">
          <InputField
            name="email"
            register={register}
            // Not `type="email"`: the field also takes a client name, and the
            // browser's own email check would block that sign-in silently.
            type="text"
            autoComplete="username"
            label={t('login.emailDsp')}
            placeholder={t('login.emailPlaceholderDsp')}
            error={errors.email?.message}
            labelClassName="text-[14px] font-medium text-grey500"
            inputClassName="h-[40px]! lg:h-[48px]! border border-grey200! px-[12px]! placeholder:text-grey300! bg-white dark:bg-background dark:border-border! dark:focus:border-dsp-cta!"
          />
          <PasswordField
            name="password"
            register={register}
            label={t('login.password')}
            placeholder={t('login.passwordPlaceholderDsp')}
            error={errors.password?.message}
            labelClassName="text-[14px] font-medium text-grey500"
            inputClassName="h-[40px]! lg:h-[48px]! border border-grey200! px-[12px]! placeholder:text-grey300! bg-white dark:bg-background dark:border-border! dark:focus:border-dsp-cta!"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5">
            <CheckboxField
              parentClassName="relative z-10 rememberCheckBox"
              className={authCheckboxClassName}
              labelClass="text-[12px]! font-normal! text-grey500!"
              label={t('login.rememberMe')}
              register={register}
              id="rememberMe"
              name="rememberMe"
              control={control}
            />
            <button
              type="button"
              onClick={() => {
                setPostAuthLoginPath(ROUTES.LOGIN.path);
                navigate(ROUTES.FORGET_PASSWORD.path);
              }}
              className="text-[12px] text-grey500 cursor-pointer hover:underline hover:text-dsp-link"
            >
              {t('login.forgotPasswordDsp')}
            </button>
          </div>
        </div>
        <div className="w-[150px] mx-auto md:w-full">
          <AuthPrimaryButton
            type="submit"
            isLoading={isLoginPending}
            title={isLoginPending ? t('login.signingIn') : t('login.signIn')}
            isDisabled={isLoginPending}
            onClick={submitLogin}
            variant={'filled'}
          />
        </div>

        <div className="flex w-full flex-col">
          <div className="flex w-full items-center gap-3 py-[32px] md:py-8">
            <div className={clsx('h-px flex-1', authMobileDividerClassName)} />
            <span className="shrink-0 whitespace-nowrap text-[12px] text-grey500 md:text-grey400">
              {t('login.orDsp')}
            </span>
            <div className={clsx('h-px flex-1', authMobileDividerClassName)} />
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-row justify-center md:flex-col gap-4">
              <SocialComingSoonButton provider="Google" />
              <SocialComingSoonButton provider="Apple" />
            </div>
            <p className="text-center text-[12px] text-grey400 dark:text-[#ffffff]">
              {t('login.hipaaDsp')}
            </p>
            <p className="text-center">
              <PrivacyPolicyLink className="dark:text-[#ffffff]" />
            </p>
          </div>
          <div
            className={clsx(
              'flex items-center rounded-[8px] border border-grey200 gap-[5px] md:gap-[10px] py-[12px] px-[12px] md:px-[16px] mt-[60px] md:mt-[30px] lg:mt-[60px] w-[300px] max-w-full mx-auto md:w-full bg-white dark:bg-background dark:md:bg-transparent md:bg-transparent dark:border-border',
              authMobileSecondaryTextClassName,
              authMobileSecurityBoxClassName
            )}
          >
            <Icon
              name="shieldPlus"
              className="size-[28px] md:size-[32px] shrink-0 stroke-[1.5px] stroke-dsp-link dark:stroke-base100 md:stroke-1 md:stroke-base100 dark:md:stroke-[#ffffff]"
            />
            <p className="text-[10px] w-full md:text-[12px] lg:text-[14px] text-grey500 text-center">
              {t('login.securityMessage')}
              <br />
              {t('login.securityStandards')}
            </p>
          </div>
        </div>
      </form>

      <Modal
        isOpen={isPasswordResetRequiredOpen}
        onClose={() => setIsPasswordResetRequiredOpen(false)}
        title={t('passwordResetRequired.title')}
        width="xs"
        footer={
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="outline"
              title={t('passwordResetRequired.cancel')}
              onClick={() => setIsPasswordResetRequiredOpen(false)}
              parentClassName="flex-1"
              className="w-full rounded-md"
            />
            <AuthPrimaryButton
              title={t('passwordResetRequired.goToForgotPassword')}
              onClick={goToForgotPassword}
              parentClassName="flex-1"
              compact
              className="w-full rounded-md"
              variant={'filled'}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-sm text-muted-foreground">
          <p>{t('passwordResetRequired.adminRequired')}</p>
          <p>{t('passwordResetRequired.useForgotPassword')}</p>
        </div>
      </Modal>
    </>
  );
};
export default LoginForm;
