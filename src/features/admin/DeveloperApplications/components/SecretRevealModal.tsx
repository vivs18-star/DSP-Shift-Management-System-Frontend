import { useEffect, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { showCustomToast } from '@lib/Common/Toast';
import { useTranslation } from 'react-i18next';

interface SecretRevealModalProps {
  /** The one-time API key. The modal is open while it is set. */
  apiKey: string | null;
  onClose: () => void;
}

/**
 * Shows a freshly issued Sandbox API key exactly once. The key lives only in
 * the parent's component state; closing requires an explicit acknowledgement.
 */
const SecretRevealModal = ({ apiKey, onClose }: SecretRevealModalProps) => {
  const { t } = useTranslation('developerApplications');
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    setAcknowledged(false);
  }, [apiKey]);

  const handleCopy = async () => {
    if (!apiKey) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      showCustomToast(t('secret.copied'), 'SUCCESS');
    } catch {
      showCustomToast(t('secret.copyFailed'), 'WARNING');
    }
  };

  const handleClose = () => {
    if (!acknowledged) return;
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(apiKey)}
      onClose={handleClose}
      hideCloseButton
      title={t('secret.title')}
      width="sm"
      className="rounded-20px"
      footer={
        <Button
          variant="filled"
          title={t('secret.done')}
          isDisabled={!acknowledged}
          onClick={handleClose}
          className="w-full rounded-xl font-bold!"
          parentClassName="w-full"
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p
          role="alert"
          className="rounded-14px border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
        >
          {t('secret.warning')}
        </p>
        <div className="flex flex-col gap-2">
          <label
            htmlFor="developer-application-api-key"
            className="text-sm font-medium text-muted-foreground"
          >
            {t('secret.label')}
          </label>
          <div className="flex items-stretch gap-2">
            <input
              id="developer-application-api-key"
              readOnly
              value={apiKey ?? ''}
              autoComplete="off"
              spellCheck={false}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-14px border border-border bg-input-background px-4 py-3 font-mono text-sm text-foreground"
            />
            <Button
              variant="outline"
              title={t('secret.copy')}
              onClick={() => void handleCopy()}
              icon={<Icon name="doc" className="icon-wrapper h-4 w-4" />}
              isIconFirst
              className="h-full rounded-xl"
            />
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className="h-4 w-4 cursor-pointer accent-primary"
          />
          {t('secret.acknowledge')}
        </label>
      </div>
    </Modal>
  );
};

export default SecretRevealModal;
