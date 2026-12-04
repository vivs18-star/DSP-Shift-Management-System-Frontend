import { useEffect, useState } from 'react';

import { useVerifyLoginOtp, useVerifyOTP } from '@api/auth';
import { queryClient } from '@api/QueryProvider';
import { StorageType, tokenStorage } from '@api/tokenStorage';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import {
  clearLoginOtpChallenge,
  clearForgotPasswordEmail,
  getForgotPasswordEmail,
  getLoginOtpChallenge,
  getPostAuthLoginPath,
  setForgotPasswordEmail
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import Icon from '@lib/Common/Icon';
import Otp from '@lib/Common/Otp';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { consumeSafePostLoginRedirect } from '@router/utils/postLoginRoute';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';

import VerificationCodeMobileImg from '@/assets/images/auth/verificationCodeMobileImg.png';
import { claimOfflineStoreForUser } from '@/db';
import { socketTokenBus } from '@/socket/socketTokenBus';

import {
  authMobileFormGapClassName,
  authMobileOtpContainerClassName,
  authMobileOtpFieldClassName,
  authMobileOtpInputClassName,
  // authMobileSectionGapClassName,
  authMobileVerificationLabelClassName
} from './authMobileStyles';
import AuthPrimaryButton from './AuthPrimaryButton';
// import {
//   authDesktopOnlyHeaderClassName,
//   authDesktopSubtitleClassName,
//   authDesktopTitleClassName,
//   authPageContainerClassName
// } from './authThemeStyles';

const OTP_LENGTH = 6;

const VerificationCode = () => {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as {
    email?: string;
    mode?: 'login-otp';
  } | null;
  const isLoginOtp = locationState?.mode === 'login-otp';
  const emailFromState = locationState?.email;
  const storedEmail = getForgotPasswordEmail();
  const email = emailFromState ?? storedEmail ?? '';
  const loginOtpChallenge = getLoginOtpChallenge();

  useEffect(() => {
    if (emailFromState) {
      setForgotPasswordEmail(emailFromState);
    }
  }, [emailFromState]);

  const { mutateAsync: verifyOTP, isPending: isVerificationPending } =
    useVerifyOTP();
  const {
    mutateAsync: verifyLoginOtp,
    isPending: isLoginOtpVerificationPending
  } = useVerifyLoginOtp();
  const [otp, setOtp] = useState('');
  const isPending = isVerificationPending || isLoginOtpVerificationPending;

  const handleSubmit = async () => {
    if (isLoginOtp) {
      if (!loginOtpChallenge?.challengeId || !otp) return;

      const response = await verifyLoginOtp({
        challengeId: loginOtpChallenge.challengeId,
        otp
      });
      const { success, data } = response;
      if (success && data?.token && data.user) {
        const storageType: StorageType = loginOtpChallenge.rememberMe
          ? 'localStorage'
          : 'sessionStorage';

        tokenStorage.clearTokens();
        queryClient.clear();
        await tokenStorage.setTokens({ accessToken: data.token }, storageType);
        if (data.refreshToken) {
          await tokenStorage.setRefreshToken(data.refreshToken, storageType);
        }
        socketTokenBus.emit(data.token);
        localStorage.setItem('_active_user_id', data.user.id);
        await claimOfflineStoreForUser(data.user.id);
        dispatchSetUser({
          ...data.user,
          token: data.token,
          refreshToken: data.refreshToken,
          permissions: data.permissions,
          mustChangePassword: false
        });
        clearLoginOtpChallenge();
        const roleSlug = data.user?.role?.slug?.toUpperCase() ?? '';
        navigate(
          consumeSafePostLoginRedirect(roleSlug) ??
            getDefaultRouteByRole(roleSlug)
        );
      }
      return;
    }

    if (email && otp) {
      const response = await verifyOTP({ email, otp });
      const { success, data } = response as unknown as {
        success: boolean;
        data: { token: string };
      };

      if (success && data?.token) {
        clearForgotPasswordEmail();
        navigate(ROUTES.RESET_PASSWORD.path, { state: { token: data.token } });
      }
    }
  };

  if (isLoginOtp && !loginOtpChallenge?.challengeId) {
    return (
      <div className={clsx('w-[472px] max-w-full')}>
        <div className="flex justify-center md:hidden mb-[-20px]">
          <img
            className="w-[314px] max-w-full"
            src={VerificationCodeMobileImg}
            alt=""
          />
        </div>
        <div className="flex w-full flex-col items-center gap-2 mb-6">
          <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
            {t('verification.sessionExpiredTitle')}
          </h4>
          <p className="text-[14px] text-grey500 text-center">
            {t('verification.sessionExpiredMessage')}
          </p>
        </div>
        <div className="flex items-center justify-center">
          <button
            className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-grey500 cursor-pointer hover:text-dsp-link"
            onClick={() =>
              navigate(getPostAuthLoginPath() ?? ROUTES.LOGIN.path)
            }
          >
            <Icon
              name="arrowLeft"
              className="size-[18px] stroke-2 stroke-grey500 group-hover:stroke-dsp-link"
            />
            <span className="inline-block group-hover:underline">
              {t('verification.backToLogin')}
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (!isLoginOtp && !email) {
    return (
      <div
        className={clsx(
          'w-[472px] max-w-full'
          // authPageContainerClassName,
          // authMobileSectionGapClassName
        )}
      >
        <div className="flex justify-center md:hidden mb-[-20px]">
          <img
            className="w-[314px] max-w-full"
            src={VerificationCodeMobileImg}
            alt=""
          />
        </div>
        <div className="flex w-full flex-col items-center gap-2 mb-6">
          <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
            {t('verification.missingEmailTitle')}
          </h4>
          <p className="text-[14px] text-grey500 text-center">
            {t('verification.missingEmailMessage')}
          </p>
        </div>
        <AuthPrimaryButton
          type="button"
          title={t('verification.requestCode')}
          parentClassName="w-full"
          onClick={() => navigate(ROUTES.FORGET_PASSWORD.path)}
          variant={'filled'}
        />
        <div className="flex items-center justify-center mt-6">
          <button
            className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-grey500 cursor-pointer hover:text-dsp-link"
            onClick={() =>
              navigate(getPostAuthLoginPath() ?? ROUTES.LOGIN.path)
            }
          >
            <Icon
              name="arrowLeft"
              className="size-[18px] stroke-2 stroke-grey500 group-hover:stroke-dsp-link"
            />
            <span className="inline-block group-hover:underline">
              {t('verification.backToLogin')}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'w-[472px] max-w-full'
        // authPageContainerClassName,
        // authMobileSectionGapClassName
      )}
    >
      <div className="flex justify-center md:hidden mb-[-20px]">
        <img
          className="w-[314px] max-w-full"
          src={VerificationCodeMobileImg}
          alt=""
        />
      </div>
      <div className="flex w-full flex-col items-center gap-2 mb-6">
        <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
          {t('verification.title')}
        </h4>
        <p className="text-[14px] text-grey500 text-center">
          {t('verification.subtitle')}
        </p>
      </div>
      <div
        className={clsx(
          'flex w-full flex-col items-center mb-[20px] gap-4',
          authMobileFormGapClassName
        )}
      >
        <p className={authMobileVerificationLabelClassName}>
          {t('verification.codeLabel')}
        </p>
        <Otp
          length={OTP_LENGTH}
          isValid={true}
          setValue={setOtp}
          className={authMobileOtpContainerClassName}
          fieldClassName={authMobileOtpFieldClassName}
          inputClassName={authMobileOtpInputClassName}
        />
      </div>
      <div className="w-[150px] max-w-full md:w-full mx-auto">
        <AuthPrimaryButton
          type="submit"
          isLoading={isPending}
          title={
            isPending ? t('verification.verifying') : t('verification.verify')
          }
          isDisabled={isPending}
          onClick={() => handleSubmit()}
          variant={'filled'}
        />
      </div>
    </div>
  );
};

export default VerificationCode;
