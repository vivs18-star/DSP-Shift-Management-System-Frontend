import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

const AuthSecurityNotice = () => {
  const { t } = useTranslation('auth');

  return (
    <div className="flex w-full gap-3 rounded-20px border border-dsp-link/30 bg-dsp-link/10 p-4 shadow-sm shadow-dsp-link/5 sm:items-center">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dsp-link/15 text-dsp-link">
        <Icon name="shield" className="icon-wrapper h-5 w-5" />
      </span>
      <div className="flex flex-1 flex-col gap-1 text-left">
        <h6 className="text-13px font-semibold leading-5 text-foreground sm:text-sm">
          {t('securityNotice.title')}
        </h6>
        <p className="text-11px font-normal leading-18px text-muted-foreground sm:text-xs sm:leading-5">
          {t('securityNotice.description')}
        </p>
      </div>
    </div>
  );
};

export default AuthSecurityNotice;
