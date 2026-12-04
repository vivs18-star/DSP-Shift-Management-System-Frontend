import { usePrivacyPolicyUrl } from '@api/accountDeletion';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type PrivacyPolicyLinkProps = {
  className?: string;
  /** URL already known to the caller (e.g. `privacyPolicyUrl` from `GET /user/me`). */
  url?: string | null;
};

/**
 * Privacy Policy link shown on sign-in, set-password and Profile Settings
 * (App Store requirement). The address comes from the API's
 * `GET /public/app-config`; the bundled `/privacy.html` is the fallback.
 */
const PrivacyPolicyLink = ({ className, url }: PrivacyPolicyLinkProps) => {
  const { t } = useTranslation('common');
  const href = usePrivacyPolicyUrl(url);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={clsx(
        'text-[12px] text-grey500 underline-offset-2 hover:underline hover:text-dsp-link',
        className
      )}
    >
      {t('privacyPolicy')}
    </a>
  );
};

export default PrivacyPolicyLink;
