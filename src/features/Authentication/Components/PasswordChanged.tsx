import {
  clearForgotPasswordEmail,
  clearPostAuthLoginPath,
  getPostAuthLoginPath
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import VerifyingAccessMobileImg from '@/assets/images/auth/verifyingAccess_mobileImg.png';

// import { authMobileSectionGapClassName } from './authMobileStyles';
import AuthPrimaryButton from './AuthPrimaryButton';
// import {
//   authDesktopOnlyHeaderClassName,
//   authDesktopSubtitleClassName,
//   authDesktopTitleClassName,
//   authPageContainerClassName
// } from './authThemeStyles';

const PasswordChanged = () => {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();

  const goToLogin = () => {
    const path = getPostAuthLoginPath() ?? ROUTES.LOGIN.path;
    clearPostAuthLoginPath();
    clearForgotPasswordEmail();
    navigate(path);
  };

  return (
    <div
      className={clsx(
        'w-[472px] max-w-full'
        // authPageContainerClassName,
        // authMobileSectionGapClassName
      )}
    >
      <div className="flex justify-center md:hidden">
        <img
          className="w-[314px] max-w-full"
          src={VerifyingAccessMobileImg}
          alt=""
        />
      </div>
      <div className="flex w-full flex-col items-center gap-2 mb-6">
        <h4 className="text-[24px] leading-[30px] lg:text-[32px] lg:leading-[40px] font-semibold text-grey500 text-center">
          {t('passwordChanged.title')}
        </h4>
        <p className="text-[14px] text-grey500 text-center">
          {t('passwordChanged.subtitle')}
        </p>
      </div>
      <AuthPrimaryButton
        title={t('passwordChanged.goToLogin')}
        parentClassName="w-full"
        onClick={goToLogin}
        variant={'filled'}
      />
    </div>
  );
};

export default PasswordChanged;
