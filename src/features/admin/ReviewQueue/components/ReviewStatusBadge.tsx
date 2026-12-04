import { useTranslation } from 'react-i18next';

import { statusBadgeClass } from '../utils';

export const ReviewStatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation('reviewQueue');
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(status)}`}
    >
      {t(`status.${status}`, { defaultValue: status })}
    </span>
  );
};

export default ReviewStatusBadge;
