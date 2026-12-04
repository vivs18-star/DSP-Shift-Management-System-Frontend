import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { FormSubmissionDTO } from '../api/types';

type CarePlanHistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  submissions: FormSubmissionDTO[];
  onView: (submission: FormSubmissionDTO) => void;
};

const CarePlanHistoryModal = ({
  isOpen,
  onClose,
  title,
  submissions,
  onView
}: CarePlanHistoryModalProps) => {
  const { t } = useTranslation('formBuilder');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title || ''}
      width="md"
      id="care-plan-history-modal"
      parentClassName="z-[110]"
    >
      {submissions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('carePlanHistory.noPastVersions')}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {submissions.map((submission) => {
            const version = submission.templateVersion?.version ?? '—';

            return (
              <li
                key={submission.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="block text-foreground">
                    {t('carePlanHistory.version', { version })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('carePlanHistory.submitted', {
                      date: formatDateTime12Hour(submission.createdAt)
                    })}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="none"
                  className="p-1.5! min-w-0 shrink-0"
                  onClick={() => onView(submission)}
                  icon={
                    <Icon
                      name="passwordvisible"
                      className="icon-wrapper h-4 w-4 text-primary"
                    />
                  }
                  aria-label={t('carePlanHistory.viewCarePlanAria', {
                    version
                  })}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
};

export default CarePlanHistoryModal;
