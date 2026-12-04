import { Fragment, useMemo } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import VerifyingAccessMobileImg from '@/assets/images/auth/verifyingAccess_mobileImg.png';

import AuthMobileHero from './AuthMobileHero';

const VerifyingAccess = ({ className }: { className?: string }) => {
  const { t } = useTranslation('auth');

  const verifyingBadges = useMemo(
    () => [
      { icon: 'shield' as const, label: t('verifying.secureConnection') },
      { icon: 'lock' as const, label: t('verifying.encrypted') },
      { icon: 'loggingenabled' as const, label: t('verifying.hipaaCompliant') }
    ],
    [t]
  );

  return (
    <div className={clsx('w-full', className)}>
      <AuthMobileHero variant="verifying" className="mb-0 hidden" />

      <div className="flex justify-center md:hidden">
        <img
          className="w-[314px] max-w-full"
          src={VerifyingAccessMobileImg}
          alt=""
        />
      </div>

      <div className="">
        <div className="hidden items-center justify-center mb-6 md:flex">
          <div className="size-[70px] lg:size-[104px]">
            <svg
              className="animate-spin size-full text-dsp-link"
              width="104"
              height="104"
              viewBox="0 0 104 104"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M98 52.0023C97.9995 61.7164 94.9238 71.181 89.2137 79.0396C83.5035 86.8983 75.4521 92.7475 66.2134 95.7491C56.9746 98.7506 47.0228 98.7503 37.7842 95.7483C28.5456 92.7462 20.4945 86.8965 14.7848 79.0375C9.0751 71.1786 5.99993 61.7138 6 51.9997C6.00007 42.2856 9.07538 32.8208 14.7852 24.9619C20.495 17.103 28.5462 11.2534 37.7848 8.25154C47.0234 5.24962 56.9753 5.24949 66.214 8.25115"
                stroke="currentColor"
                stroke-width="10"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="text-center">
          <h4 className="text-[24px] leading-[30px] text-grey500 font-semibold mb-2">
            {t('verifying.title')}
          </h4>
          <p className="text-[15px] text-grey500 text-center">
            {t('verifying.subtitle')}
          </p>
        </div>
        <ul className="flex items-start justify-center mt-[20px] md:justify-center gap-[10px] lg:gap-[20px] flex-wrap gap-y-[10px] gap-x-[10px] lg:gap-y-[10px] lg:gap-x-[20px]">
          {verifyingBadges.map((badge, index) => (
            <Fragment key={badge.label}>
              {index > 0 && (
                <li
                  className="w-px self-stretch bg-border dark:bg-[#364153]"
                  aria-hidden
                />
              )}
              <li className="flex items-center gap-1.5 lg:gap-2.5 w-auto">
                <Icon
                  name={badge.icon}
                  className="size-[14px] md:size-[16px] text-dsp-link stroke-2 stroke-dsp-link shrink-0"
                />
                <span className="text-[10px] md:text-[12px] text-base500 dark:text-[#ffffff]">
                  {badge.label}
                </span>
              </li>
            </Fragment>
          ))}
        </ul>
      </div>
    </div>
  );
};
export default VerifyingAccess;
