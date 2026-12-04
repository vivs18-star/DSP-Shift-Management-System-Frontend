import { useTranslation } from 'react-i18next';

/**
 * Unofficial marker for time entries captured offline on a DSP device
 * (status OFFLINE_PENDING_REVIEW). Display-only.
 */
const OfflineClockBadge = ({ className = '' }: { className?: string }) => {
  const { t } = useTranslation('shiftsManagement');
  return (
    <span
      data-testid="offline-pending-review-badge"
      title={t('offlineClock.badgeTitle')}
      className={`inline-flex items-center whitespace-nowrap text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700 ${className}`}
    >
      {t('offlineClock.badge')}
    </span>
  );
};

export default OfflineClockBadge;
