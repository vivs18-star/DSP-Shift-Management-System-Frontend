import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  getAnnouncementStatus,
  type AnnouncementStatus
} from '../utils/announcementStatus';

const ANNOUNCEMENT_STATUS_PILL_CLASS: Record<AnnouncementStatus, string> = {
  ACTIVE:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40',
  EXPIRED:
    'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/40'
};

type AnnouncementStatusPillProps = {
  expiresAt?: string | null;
  className?: string;
};

const AnnouncementStatusPill: React.FC<AnnouncementStatusPillProps> = ({
  expiresAt,
  className
}) => {
  const { t } = useTranslation('announcements');
  const status = getAnnouncementStatus(expiresAt);

  return (
    <span
      className={clsx(
        'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider inline-flex',
        ANNOUNCEMENT_STATUS_PILL_CLASS[status],
        className
      )}
    >
      {t(`status.${status}`, { defaultValue: status })}
    </span>
  );
};

export default AnnouncementStatusPill;
