import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  authMobileIllustrations,
  type AuthMobileIllustrationVariant
} from './authMobileIllustrations';
import {
  authMobileHeroContainerClassName,
  authMobileSubtitleClassName,
  authMobileTitleClassName
} from './authMobileStyles';

type AuthMobileHeroVariant = Exclude<AuthMobileIllustrationVariant, 'login'>;

interface AuthMobileHeroProps {
  variant: AuthMobileHeroVariant;
  className?: string;
}

const heroCopyKeys: Record<
  AuthMobileHeroVariant,
  { title: string; subtitle: string; alt: string }
> = {
  forgot: {
    title: 'forgotPassword.title',
    subtitle: 'forgotPassword.subtitle',
    alt: 'mobileIllustration.forgot'
  },
  verification: {
    title: 'verification.title',
    subtitle: 'verification.subtitle',
    alt: 'mobileIllustration.verification'
  },
  reset: {
    title: 'resetPassword.title',
    subtitle: 'resetPassword.subtitle',
    alt: 'mobileIllustration.reset'
  },
  success: {
    title: 'passwordChanged.title',
    subtitle: 'passwordChanged.subtitle',
    alt: 'mobileIllustration.success'
  },
  verifying: {
    title: 'verifying.title',
    subtitle: 'verifying.subtitle',
    alt: 'mobileIllustration.verifying'
  }
};

const AuthMobileHero = ({ variant, className }: AuthMobileHeroProps) => {
  const { t } = useTranslation('auth');
  const illustration = authMobileIllustrations[variant];
  const copyKeys = heroCopyKeys[variant];

  if (!illustration || !copyKeys) {
    return null;
  }

  return (
    <div className={clsx(authMobileHeroContainerClassName, className)}>
      <div className={illustration.frameClassName}>
        <img
          src={illustration.src}
          alt={t(copyKeys.alt)}
          className={illustration.imageClassName}
          draggable={false}
        />
      </div>
      <div className="flex flex-col gap-1">
        <h4 className={authMobileTitleClassName}>{t(copyKeys.title)}</h4>
        <p className={authMobileSubtitleClassName}>{t(copyKeys.subtitle)}</p>
      </div>
    </div>
  );
};

export default AuthMobileHero;
