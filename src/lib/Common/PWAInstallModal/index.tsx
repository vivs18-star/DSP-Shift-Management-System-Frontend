import { useState } from 'react';

import { Trans, useTranslation } from 'react-i18next';

import Button from '../Button';
import Icon from '../Icon';
import Modal from '../Modal';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: (doNotRemind: boolean) => void;
  onInstall: () => void;
}

const PWAInstallModal = ({
  isOpen,
  onClose,
  onInstall
}: PWAInstallModalProps) => {
  const { t } = useTranslation('layout');
  const [doNotRemind, setDoNotRemind] = useState(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => onClose(doNotRemind)}
      title={t('pwa.title')}
      footerInnerClassName="gap-5"
      footer={
        <>
          <Button
            variant="outline"
            title={t('pwa.maybeLater')}
            onClick={(e) => {
              e.stopPropagation();
              onClose(doNotRemind);
            }}
            className="w-full rounded-10px font-semibold!"
            parentClassName="w-2/4"
          />
          <Button
            variant="filled"
            title={t('pwa.installNow')}
            onClick={(e) => {
              e.stopPropagation();
              onInstall();
            }}
            className="w-full rounded-10px font-semibold!"
            parentClassName="w-2/4"
          />
        </>
      }
    >
      <div className="flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <Icon name="success" className="icon-wrapper w-7 h-7 text-primary" />
        </div>

        <p className="text-lg sm:text-base text-muted-foreground">
          <Trans
            i18nKey="pwa.description"
            ns="layout"
            components={{ strong: <b /> }}
          />
        </p>

        <p className="text-sm text-muted-foreground/70">
          {t('pwa.settingsHint')}
        </p>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={doNotRemind}
            onChange={(e) => setDoNotRemind(e.target.checked)}
            className="checkbox_icon h-18px w-18px rounded cursor-pointer"
          />
          <span className="text-sm text-muted-foreground">
            {t('pwa.doNotRemind')}
          </span>
        </label>
      </div>
    </Modal>
  );
};

export default PWAInstallModal;
