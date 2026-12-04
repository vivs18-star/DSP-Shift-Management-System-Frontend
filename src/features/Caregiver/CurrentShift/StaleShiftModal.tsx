import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type Props = {
  isOpen: boolean;
  shiftStartedAt: string;
  onDismiss: () => void;
  onLogout: () => void;
};

function elapsedParts(startedAt: string) {
  const ms = Date.now() - new Date(startedAt).getTime();
  const hours = Math.floor(ms / (1000 * 60 * 60));
  return { days: Math.floor(hours / 24), hours: hours % 24, totalHours: hours };
}

const StaleShiftModal = ({
  isOpen,
  shiftStartedAt,
  onDismiss,
  onLogout
}: Props) => {
  const { t } = useTranslation('dsp');
  const elapsed = elapsedParts(shiftStartedAt);
  const elapsedLabel =
    elapsed.days > 0
      ? t('currentShift.stale.elapsedDaysHours', elapsed)
      : t('currentShift.stale.elapsedHours', { hours: elapsed.totalHours });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDismiss}
      title={t('currentShift.stale.title')}
      width="sm"
    >
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-grey400">
          {t('currentShift.stale.description', { elapsed: elapsedLabel })}
        </p>
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="none"
            title={t('currentShift.stale.dismiss')}
            onClick={onDismiss}
            className="h-9 rounded-lg border border-grey200 px-4 text-sm font-medium text-grey500 hover:bg-grey50"
          />
          <Button
            type="button"
            variant="none"
            title={t('currentShift.stale.logoutRefresh')}
            onClick={onLogout}
            className="h-9 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
          />
        </div>
      </div>
    </Modal>
  );
};

export default StaleShiftModal;
