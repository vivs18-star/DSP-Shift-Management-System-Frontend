import { useEffect, useMemo, type ReactNode } from 'react';

import LanguageSwitcher from '@components/LanguageSwitcher';
import Footer from '@lib/Common/Footer';
import { useTranslation } from 'react-i18next';

import LoginMobileBG from '@/assets/images/auth/loginMobileBG.png';
import LoginMobileBGDark from '@/assets/images/auth/loginMobileBGDark.png';
import LoginOthersMobileBG from '@/assets/images/auth/loginOthersMobileBG.png';
import LoginOthersMobileBGDark from '@/assets/images/auth/loginOthersMobileBGDark.png';
import AuthMobileBackground from '@/assets/images/auth/mobile/auth-mobile-background.png';

import { resolveLoginHeroSlide } from '../utils/loginHeroBanner';

import AuthMobileHero from './AuthMobileHero';
// import {
//   authDesktopHeroFrameClassName,
//   authDesktopHeroPanelClassName,
//   authFooterContentClassName,
//   authFooterParentClassName,
//   authFooterSeparatorClassName,
//   authFormPanelClassName,
//   authFormScrollAreaClassName,
//   authFormWrapperClassName,
//   authMobileBackgroundWrapperClassName,
//   authShellClassName
// } from './authThemeStyles';

export type AuthVisualVariant =
  | 'login'
  | 'forgot'
  | 'verification'
  | 'reset'
  | 'success';

interface AuthVisualLayoutProps {
  children: ReactNode;
  variant: AuthVisualVariant;
}

const AuthVisualLayout = ({ children, variant }: AuthVisualLayoutProps) => {
  const { t: tAuth } = useTranslation('auth');
  const loginHero = useMemo(() => resolveLoginHeroSlide(), []);
  useEffect(() => {
    document.body.classList.add('auth-mobile-shell');
    return () => {
      document.body.classList.remove('auth-mobile-shell');
    };
  }, []);

  return (
    <div className="authPages">
      {variant == 'login' ? (
        <>
          <img
            src={LoginMobileBG}
            alt="Connect. Care. Support."
            className="fixed bottom-0 left-0 w-full! h-auto! dark:hidden block md:hidden"
          />
          <img
            src={LoginMobileBGDark}
            alt="Connect. Care. Support."
            className="fixed bottom-0 left-0 w-full! h-screen! object-cover object-center hidden dark:block md:hidden"
          />
        </>
      ) : (
        <>
          <img
            src={LoginOthersMobileBG}
            alt="Connect. Care. Support."
            className="fixed bottom-0 left-0 w-full! h-auto! dark:hidden block md:hidden"
          />
          <img
            src={LoginOthersMobileBGDark}
            alt="Connect. Care. Support."
            className="fixed bottom-0 left-0 w-full! h-screen! object-cover object-center hidden dark:block md:hidden"
          />
        </>
      )}

      <div aria-hidden className="hidden">
        <img
          src={AuthMobileBackground}
          alt=""
          className="absolute inset-0 size-full object-cover object-center"
        />
      </div>

      <main className="relative z-10 grid h-full min-h-0 grid-cols-1 md:grid-cols-2">
        <section className="auth-desktop-hero-panel hidden h-screen bg-peach-50 p-[14px] md:flex md:items-center md:justify-center lg:p-[20px] dark:bg-base400">
          <div className="auth-desktop-hero-frame relative overflow-hidden rounded-[24px] border border-grey200 2xl:rounded-[60px] dark:border-brand300">
            <img
              src={loginHero.light}
              alt={tAuth('visual.heroAlt')}
              className="auth-desktop-hero-img dark:hidden"
            />
            <img
              src={loginHero.dark}
              alt={tAuth('visual.heroAlt')}
              className="auth-desktop-hero-img hidden dark:block"
            />
          </div>
        </section>

        <section className="relative border-l border-l-grey100 flex flex-col h-screen dark:border-l-0 dark:md:bg-background">
          <div className="absolute right-5 top-5 z-20 lg:right-8 lg:top-6">
            <LanguageSwitcher compact showHoverLabel />
          </div>
          <div className="h-full flex flex-auto overflow-y-auto overflow-x-hidden">
            <div className="m-auto py-10 px-6 max-w-full relative z-[4]">
              {variant !== 'login' && (
                <AuthMobileHero className="hidden" variant={variant} />
              )}
              {children}
            </div>
          </div>
          <Footer
            listClassName="gap-y-[10px] gap-x-[10px] lg:gap-y-[10px] lg:gap-x-[20px]"
            parentClassName="py-[12px] px-[10px] lg:px-[20px] border-t border-t-grey100 border-l border-l-grey100 flex-none dark:border-l-0 dark:border-t-border dark:bg-surface"
          />
        </section>
      </main>
    </div>
  );
};

export default AuthVisualLayout;
